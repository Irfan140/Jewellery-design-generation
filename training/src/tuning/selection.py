"""Rank exported adapters on fixed generation prompts and validation loss."""
import json
import math
import shutil

import torch
from PIL import Image

from src.evaluation.samples import load_adapter
from src.models.sd15 import load_pipeline


def alignment(matrix, loss, penalty):
    """Rows cycle through prompts once for each seed."""
    n = matrix.shape[1]
    if n < 2 or not len(matrix) or len(matrix) % n or not torch.isfinite(matrix).all():
        raise ValueError("Expected finite CLIP scores for complete prompt sets")
    indices = torch.arange(len(matrix), device=matrix.device)
    labels = indices % n
    correct = matrix[indices, labels]
    negatives = matrix.clone()
    negatives[indices, labels] = -torch.inf
    margin = (correct - negatives.max(1).values).mean().item()
    return dict(clip_cosine=correct.mean().item(), clip_margin=margin,
                clip_top1=(matrix.argmax(1) == labels).float().mean().item(),
                val_loss=loss, selection_score=margin - penalty * loss)


@torch.inference_mode()
def select(cfg, out, candidates, log):
    from transformers import CLIPModel, CLIPProcessor

    settings = cfg["selection"]
    prompts, seeds = settings["prompts"], settings["seeds"]
    if len(set(prompts)) != len(prompts) or len(prompts) < 2 or not seeds:
        raise ValueError("Use distinct prompts and at least one seed")
    options = cfg["evaluation"]
    size = cfg["data"]["resolution"]
    base = settings["model"]
    revision = settings["revision"]
    processor = CLIPProcessor.from_pretrained(base, revision=revision)
    clip = CLIPModel.from_pretrained(base, revision=revision).eval().to("cuda")
    pipe = load_pipeline(cfg["model"]["base"])
    pipe.set_progress_bar_config(disable=True)
    results = []
    for step, loss, folder in candidates:
        load_adapter(pipe, folder)
        pipe.set_adapters("ringfir", adapter_weights=float(settings["strength"]))
        images = []
        for seed in seeds:
            for prompt in prompts:
                gen = torch.Generator("cuda").manual_seed(seed)
                result = pipe(prompt, generator=gen, height=size, width=size,
                              guidance_scale=options["guidance"], num_inference_steps=options["steps"])
                images.append(result.images[0])
        batch = processor(text=prompts, images=images, padding=True, return_tensors="pt").to("cuda")
        features = clip(**batch)
        scores = alignment(features.image_embeds @ features.text_embeds.T, loss,
                           settings["loss_weight"])
        if not math.isfinite(scores["selection_score"]):
            raise ValueError("Non-finite checkpoint score")
        grid = Image.new("RGB", (256 * len(prompts), 256 * len(seeds)))
        for i, im in enumerate(images):
            grid.paste(im.resize((256, 256)), (256 * (i % len(prompts)), 256 * (i // len(prompts))))
        path = out / f"selection-{step}.png"
        grid.save(path)
        log.call("log_artifact", str(path))
        log.call("log_metrics", {k:v for k,v in scores.items() if k != "val_loss"}, step=step)
        print("Checkpoint", step, scores, flush=True)
        results.append(dict(step=step, **scores))
        pipe.unload_lora_weights()
    index = max(range(len(results)), key=lambda i: results[i]["selection_score"])
    shutil.copytree(candidates[index][2], out / "selected", dirs_exist_ok=True)
    report = dict(winner=results[index], checkpoints=results)
    (out / "selection.json").write_text(json.dumps(report, indent=2))
    log.call("log_artifact", str(out / "selection.json"))
    log.call("log_artifact", str(out / "selected/pytorch_lora_weights.safetensors"), "selected")
    return results[index]
