import os

import torch


def load_pipeline(base):
    # Transformers must see this before any optional backend imports.
    os.environ["USE_TF"] = "0"
    from diffusers import StableDiffusionPipeline
    from diffusers.pipelines.stable_diffusion.safety_checker import StableDiffusionSafetyChecker
    from transformers import CLIPTextModel

    # Use the Transformers dtype keyword for CLIP and the checker. Diffusers
    # 0.35 still uses torch_dtype for its own models.
    def component(cls, folder):
        return cls.from_pretrained(base, subfolder=folder, dtype=torch.float16,
                                   use_safetensors=True)

    return StableDiffusionPipeline.from_pretrained(
        base, torch_dtype=torch.float16, use_safetensors=True,
        text_encoder=component(CLIPTextModel, "text_encoder"),
        safety_checker=component(StableDiffusionSafetyChecker, "safety_checker"),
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
        r=config["rank"], lora_alpha=config["rank"], init_lora_weights="gaussian",
        target_modules=config["targets"],
    ))
    for param in pipe.unet.parameters():
        if param.requires_grad:
            param.data = param.data.float()
    if config["gradient_checkpointing"]:
        pipe.unet.enable_gradient_checkpointing()
    pipe.unet.train()
    return pipe, noise


def export(pipe, folder):
    from diffusers.utils import convert_state_dict_to_diffusers
    from peft import get_peft_model_state_dict

    weights = convert_state_dict_to_diffusers(get_peft_model_state_dict(pipe.unet))
    pipe.save_lora_weights(str(folder), unet_lora_layers=weights, safe_serialization=True)
