import os

import torch


def load_pipeline(base):
    # Transformers must see this before any optional backend imports.
    os.environ["USE_TF"] = "0"
    from diffusers import StableDiffusionPipeline
    from transformers import CLIPTextModel

    return StableDiffusionPipeline.from_pretrained(
        base, torch_dtype=torch.float16, use_safetensors=True,
        text_encoder=CLIPTextModel.from_pretrained(
            base, subfolder="text_encoder", dtype=torch.float16, use_safetensors=True
        ),
    ).to("cuda")


def build(config):
    pipe = load_pipeline(config["base"])
    from diffusers import DDPMScheduler
    from peft import LoraConfig

    noise = DDPMScheduler.from_config(pipe.scheduler.config)
    for module in (pipe.unet, pipe.vae, pipe.text_encoder):
        module.requires_grad_(False).eval()
    pipe.vae.float()
    pipe.unet.add_adapter(LoraConfig(
        r=config["rank"], lora_alpha=config.get("alpha", config["rank"]), init_lora_weights="gaussian",
        target_modules=config["targets"],
    ))
    for param in pipe.unet.parameters():
        if param.requires_grad:
            param.data = param.data.float()
    if config["gradient_checkpointing"]:
        pipe.unet.enable_gradient_checkpointing()
    pipe.unet.train()
    return pipe, noise


def portable_weights(weights, config):
    """Diffusers exports omit PEFT alpha. Fold alpha/r into each B matrix."""
    ratio = config.lora_alpha / config.r
    if ratio == 1:
        return weights
    if not any(".lora_B." in k for k in weights):
        raise ValueError("Cannot apply LoRA scaling without B matrices")
    return {k: v * ratio if ".lora_B." in k else v for k, v in weights.items()}


def export(pipe, folder):
    from diffusers.utils import convert_state_dict_to_diffusers
    from peft import get_peft_model_state_dict

    state = get_peft_model_state_dict(pipe.unet)
    weights = convert_state_dict_to_diffusers(portable_weights(state, pipe.unet.peft_config["default"]))
    pipe.save_lora_weights(str(folder), unet_lora_layers=weights, safe_serialization=True)
