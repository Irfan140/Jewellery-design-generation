"""Deploy from application/inference with modal deploy modal_app.py."""
from functools import lru_cache
from pathlib import Path
import os

import modal

root = Path(__file__).resolve().parent
remote_weights = "/models/pytorch_lora_weights.safetensors"
project = root / "pyproject.toml"

app = modal.App("ringfir-inference")
base = modal.Image.debian_slim(python_version="3.12")
cpu = base.pip_install_from_pyproject(str(project)).add_local_python_source("app")
gpu = (
    base.pip_install_from_pyproject(str(project), optional_dependencies=["live"])
    .env({"HF_HOME": "/cache/huggingface", "USE_TF": "0"})
    .add_local_python_source("app")
)
# Only the deploying machine has the repository and the local adapter.
idle_seconds = 30
if modal.is_local():
    from dotenv import dotenv_values
    config = dotenv_values(root / ".env")
    idle_seconds = int(os.getenv("GPU_IDLE_SECONDS", config.get("GPU_IDLE_SECONDS", "30")))
    if not 2 <= idle_seconds <= 3600:
        raise ValueError("GPU_IDLE_SECONDS must be between 2 and 3600")
    from app.core.config import DEFAULT_PATH
    from app.models.pipeline import verify_weights

    weights = (root / DEFAULT_PATH).resolve()
    verify_weights(weights)
    gpu = gpu.add_local_file(str(weights), remote_weights)

cache = modal.Volume.from_name("ringfir-model-cache", create_if_missing=True)


@lru_cache(maxsize=1)
def worker():
    from app.core.config import EngineSettings
    from app.services.generation import LocalGenerator
    return LocalGenerator(EngineSettings(mode="live", weights=remote_weights, timeout=140))


@app.function(image=gpu, gpu="T4", max_containers=1, min_containers=0,
              scaledown_window=idle_seconds, timeout=150, volumes={"/cache": cache})
def run_gpu(payload, seeds):
    from app.models.pipeline import Filtered, GPUUnavailable
    from app.schemas.generation import Generation

    try:
        return "ok", worker()(Generation.model_validate(payload), seeds)
    except GPUUnavailable:
        return "unavailable", []
    except Filtered:
        return "filtered", []
    except TimeoutError:
        return "timeout", []


@app.function(image=cpu, secrets=[modal.Secret.from_name("ringfir-api")],
              timeout=150, max_containers=2)
@modal.asgi_app()
def web():
    from app.core.config import Settings
    from app.main import create_app
    from app.models.pipeline import Filtered, GPUUnavailable

    settings = Settings.load().model_copy(update={"mode": "live"})

    def remote_generate(payload, seeds):
        call = run_gpu.spawn(payload.model_dump(), seeds)
        try:
            status, images = call.get(timeout=settings.timeout)
        except (TimeoutError, modal.exception.TimeoutError):
            call.cancel()
            raise TimeoutError from None
        if status == "unavailable":
            raise GPUUnavailable
        if status == "filtered":
            raise Filtered
        if status == "timeout":
            raise TimeoutError
        return images

    return create_app(settings, remote_generate)
