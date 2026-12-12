import json
from pathlib import Path

import torch
from PIL import Image


def compare(cfg, adapter, out, prompts):
    from diffusers import StableDiffusionPipeline

    pipe = StableDiffusionPipeline.from_pretrained(
        cfg["model"]["base"], torch_dtype=torch.float16, use_safetensors=True,
    ).to("cuda")
    options = cfg["evaluation"]
    size = cfg["data"]["resolution"]
    grid = Image.new("RGB", (size * len(prompts), size * 2))
    for row in range(2):
        if row:
            pipe.load_lora_weights(str(Path(adapter).resolve()))
        for i, prompt in enumerate(prompts):
            gen = torch.Generator("cuda").manual_seed(cfg["seed"] + i)
            image = pipe(prompt, generator=gen, height=size, width=size,
                         num_inference_steps=options["steps"],
                         guidance_scale=options["guidance"]).images[0]
            grid.paste(image, (i * size, row * size))
    out.mkdir(exist_ok=True, parents=True)
    grid.save(out / "comparison.png")
    (out / "prompts.json").write_text(json.dumps(prompts, indent=2))
