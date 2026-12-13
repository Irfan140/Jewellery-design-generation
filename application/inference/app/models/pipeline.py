import hashlib
import os
from pathlib import Path
from time import monotonic

from app.core.config import BASE, SHA256
from app.services.storage import encode_png


class Filtered(Exception):
    pass


def verify_weights(path: Path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA256:
        raise ValueError("Expected the verified Original 1200 adapter")


class GPUUnavailable(Exception):
    pass


def attach_adapter(pipe, path):
    state, alphas = pipe.lora_state_dict(str(path.parent), weight_name=path.name)
    if not state or any(not key.startswith("unet.") for key in state):
        raise ValueError("Expected U-Net-only LoRA weights")
    pipe.load_lora_into_unet(state, network_alphas=alphas, unet=pipe.unet,
                             adapter_name="original_1200")
    if "original_1200" not in pipe.unet.peft_config:
        raise RuntimeError("Adapter registration failed")


def load_pipeline(weights: Path):
    verify_weights(weights)
    os.environ["USE_TF"] = "0"
    import torch
    import diffusers
    from diffusers import AutoencoderKL, StableDiffusionPipeline, UNet2DConditionModel
    from diffusers.pipelines.stable_diffusion.safety_checker import StableDiffusionSafetyChecker
    from transformers import CLIPImageProcessor, CLIPTextModel, CLIPTokenizer

    if not torch.cuda.is_available():
        raise GPUUnavailable("Live inference requires CUDA")

    # Download one consistent snapshot. Diffusers 0.35 uses torch_dtype, while
    # Transformers 4.57 expects dtype for both CLIP models.
    folder = Path(StableDiffusionPipeline.download(BASE, use_safetensors=True))
    config = StableDiffusionPipeline.load_config(str(folder))
    library, name = config["scheduler"]
    if library != "diffusers" or not name.endswith("Scheduler"):
        raise ValueError("Unexpected base model scheduler")
    scheduler = getattr(diffusers, name).from_pretrained(folder / "scheduler")
    diffusion = dict(torch_dtype=torch.float16, use_safetensors=True)
    clip = dict(dtype=torch.float16, use_safetensors=True)
    pipe = StableDiffusionPipeline(
        vae=AutoencoderKL.from_pretrained(folder / "vae", **diffusion),
        unet=UNet2DConditionModel.from_pretrained(folder / "unet", **diffusion),
        text_encoder=CLIPTextModel.from_pretrained(folder / "text_encoder", **clip),
        tokenizer=CLIPTokenizer.from_pretrained(folder / "tokenizer"),
        scheduler=scheduler,
        safety_checker=StableDiffusionSafetyChecker.from_pretrained(folder / "safety_checker", **clip),
        feature_extractor=CLIPImageProcessor.from_pretrained(folder / "feature_extractor"),
    )
    attach_adapter(pipe, weights)
    pipe.set_progress_bar_config(disable=True)
    return pipe.to("cuda")


def render(pipe, request, seeds, deadline):
    import torch

    def check_time(_pipe, _step, _timestep, kwargs):
        if monotonic() >= deadline:
            raise TimeoutError
        return kwargs

    pipe.set_adapters("original_1200", adapter_weights=request.strength)
    outputs = []
    with torch.inference_mode():
        for seed in seeds:
            if monotonic() >= deadline:
                raise TimeoutError
            result = pipe(
                request.prompt, negative_prompt=request.negative_prompt or None,
                generator=torch.Generator("cuda").manual_seed(seed),
                width=request.width, height=request.height,
                num_inference_steps=request.steps, guidance_scale=request.guidance_scale,
                callback_on_step_end=check_time,
            )
            if result.nsfw_content_detected is None or any(result.nsfw_content_detected):
                raise Filtered
            outputs.append(encode_png(result.images[0]))
    return outputs
