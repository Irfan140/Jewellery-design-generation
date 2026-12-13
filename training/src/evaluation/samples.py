import json
from pathlib import Path

import torch
from PIL import Image


def load_adapter(pipe, adapter):
    # SD 1.5 Diffusers returns both the tensor mapping and optional network alphas.
    weights, alphas = pipe.lora_state_dict(str(Path(adapter).resolve()))
    if not weights or any(not key.startswith("unet.") for key in weights):
        raise ValueError("Expected an exported U-Net-only LoRA adapter")
    pipe.load_lora_into_unet(weights, network_alphas=alphas, unet=pipe.unet,
                             adapter_name="ringfir")
    if "ringfir" not in pipe.unet.peft_config:
        raise RuntimeError("The RingFIR adapter did not load")


def compare(cfg, adapter, out, prompts):
    from src.models.sd15 import load_pipeline

    pipe = load_pipeline(cfg["model"]["base"])
    options = cfg["evaluation"]
    size = cfg["data"]["resolution"]
    grid = Image.new("RGB", (size * len(prompts), size * 2))
    for row in range(2):
        if row:
            load_adapter(pipe, adapter)
            pipe.set_adapters("ringfir", adapter_weights=options.get("strength", 1.0))
        for i, prompt in enumerate(prompts):
            gen = torch.Generator("cuda").manual_seed(cfg["seed"] + i)
            image = pipe(prompt, generator=gen, height=size, width=size,
                         num_inference_steps=options["steps"],
                         guidance_scale=options["guidance"]).images[0]
            grid.paste(image, (i * size, row * size))
    out.mkdir(exist_ok=True, parents=True)
    grid.save(out / "comparison.png")
    (out / "prompts.json").write_text(json.dumps(prompts, indent=2))
