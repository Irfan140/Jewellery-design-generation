"""Deploy from application/inference with modal deploy modal_app.py."""
from functools import lru_cache
from pathlib import Path
import os

import modal

root = Path(__file__).resolve().parent
ADAPTER_REPO = "Irfan140/JDG-SD15-LoRA"
# v1.0.0, pinned to the immutable commit even if the tag moves.
ADAPTER_REVISION = "a3a21053e274b62330604ffdc917cf8228d13bb6"
project = root / "pyproject.toml"

app = modal.App("ringfir-inference")
base = modal.Image.debian_slim(python_version="3.12")
cpu = base.pip_install_from_pyproject(str(project)).add_local_python_source("app")
gpu = (
    base.pip_install_from_pyproject(str(project), optional_dependencies=["live"])
    .env({"HF_HOME": "/cache/huggingface", "USE_TF": "0"})
    .add_local_python_source("app")
)
# Read deployment settings only on the deploying machine.
idle_seconds = 30
if modal.is_local():
    from dotenv import dotenv_values
    config = dotenv_values(root / ".env")
    idle_seconds = int(os.getenv("GPU_IDLE_SECONDS", config.get("GPU_IDLE_SECONDS", "30")))
    if not 2 <= idle_seconds <= 3600:
        raise ValueError("GPU_IDLE_SECONDS must be between 2 and 3600")

cache = modal.Volume.from_name("ringfir-model-cache", create_if_missing=True)


@lru_cache(maxsize=1)
def worker():
    from app.core.config import EngineSettings
    from app.services.generation import LocalGenerator
    from app.models.pipeline import verify_weights
    from huggingface_hub import hf_hub_download

    weights = Path(hf_hub_download(
        repo_id=ADAPTER_REPO,
        filename="pytorch_lora_weights.safetensors",
        revision=ADAPTER_REVISION,
        token=False,
    ))
    verify_weights(weights)
    return LocalGenerator(EngineSettings(mode="live", weights=weights, timeout=140))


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
