import torch


def build(config):
    from diffusers import DDPMScheduler, StableDiffusionPipeline
    from peft import LoraConfig

    pipe = StableDiffusionPipeline.from_pretrained(
        config["base"], torch_dtype=torch.float16, use_safetensors=True,
        safety_checker=None, feature_extractor=None,
    )
    noise = DDPMScheduler.from_config(pipe.scheduler.config)
    for module in (pipe.unet, pipe.vae, pipe.text_encoder):
        module.requires_grad_(False).eval()
    pipe.to("cuda")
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
