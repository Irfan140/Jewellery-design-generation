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


def load_pipeline(weights: Path):
    verify_weights(weights)
    os.environ["USE_TF"] = "0"
    import torch
    from diffusers import StableDiffusionPipeline
    from transformers import CLIPTextModel

    if not torch.cuda.is_available():
        raise RuntimeError("Live inference requires CUDA")
    encoder = CLIPTextModel.from_pretrained(
        BASE, subfolder="text_encoder", dtype=torch.float16, use_safetensors=True
    )
    pipe = StableDiffusionPipeline.from_pretrained(
        BASE, torch_dtype=torch.float16, use_safetensors=True, text_encoder=encoder
    )
    if pipe.safety_checker is None:
        raise RuntimeError("Missing safety checker")
    pipe.load_lora_weights(str(weights.parent), weight_name=weights.name,
                           adapter_name="original_1200")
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
