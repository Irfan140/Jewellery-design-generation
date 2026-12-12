import gc
import hashlib
import json
import math
from pathlib import Path
import shutil

import torch

from src.data.dataloader import batches
from src.evaluation.metrics import validate
from src.evaluation.plots import plot
from src.models.sd15 import build, export
from src.tracking.mlflow_utils import tracking
from src.training import checkpoint
from src.training.loss import diffusion_loss


def fingerprint(cfg, train, val):
    keys = ("seed", "batch_size", "gradient_accumulation", "learning_rate", "model",
            "max_grad_norm", "validation_images")
    settings = {k: cfg[k] for k in keys}
    payload = [settings, cfg["data"]["resolution"], train, val]
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()


def require_gpu():
    if not torch.cuda.is_available():
        raise RuntimeError("Enable a Kaggle GPU, or run train.py --check for CPU validation")


def fit(cfg, train, val, resume=None, name="train"):
    require_gpu()
    for key in ("max_steps", "batch_size", "gradient_accumulation", "validation_images",
                "log_every", "checkpoint_every", "validate_every", "learning_rate"):
        if cfg[key] <= 0:
            raise ValueError(key)
    out = Path(cfg["output_dir"])
    out.mkdir(parents=True, exist_ok=True)
    latest = out / "latest.pt"
    if latest.exists() and not resume:
        raise FileExistsError(f"Use --resume {latest} or a new --output directory")
    signature = fingerprint(cfg, train, val)
    torch.manual_seed(cfg["seed"])
    with tracking(cfg, out, name) as log:
        pipe, scheduler = build(cfg["model"])
        params = [p for p in pipe.unet.parameters() if p.requires_grad]
        opt = torch.optim.AdamW(params, lr=cfg["learning_rate"])
        scaler = torch.amp.GradScaler("cuda")
        step, history, best = 0, [], float("inf")
        rank_adapters = cfg.get("selection", {}).get("enabled", False)
        candidates = []
        if resume:
            step, history, best = checkpoint.restore(resume, pipe.unet, opt, scaler, signature)
            if step >= cfg["max_steps"]:
                raise ValueError("Increase --steps beyond the saved optimizer step")
            if rank_adapters:
                for item in history:
                    folder = Path(resume).parent / "candidates" / str(item["step"])
                    if "val_loss" in item and folder.is_dir():
                        candidates.append((item["step"], item["val_loss"], folder))
            previous = Path(resume).parent / "best"
            if previous.is_dir() and previous.resolve() != (out / "best").resolve():
                shutil.copytree(previous, out / "best", dirs_exist_ok=True)
            elif not previous.is_dir():
                best = float("inf")
        log.call("log_params", dict(train_images=len(train), val_images=len(val),
                 resumed_at=step, signature=signature, trainable=sum(p.numel() for p in params)))
        (out / "validation.json").write_text(json.dumps(val, indent=2))
        accumulation = cfg["gradient_accumulation"]
        stream = batches(train, cfg, step * accumulation)
        while step < cfg["max_steps"]:
            # Retry the same samples if fp16 scaling overflows.
            group = [next(stream) for _ in range(accumulation)]
            for attempt in range(20):
                opt.zero_grad(set_to_none=True)
                loss_sum = 0.0
                for batch in group:
                    loss = diffusion_loss(pipe, scheduler, batch) / accumulation
                    loss_sum += loss.detach().item()
                    scaler.scale(loss).backward()
                if not math.isfinite(loss_sum):
                    raise FloatingPointError("Non-finite denoising loss")
                scaler.unscale_(opt)
                torch.nn.utils.clip_grad_norm_(params, cfg["max_grad_norm"])
                scale = scaler.get_scale()
                scaler.step(opt)
                scaler.update()
                if scaler.get_scale() >= scale:
                    break
            else:
                raise FloatingPointError("Repeated gradient overflow")
            step += 1
            last = step == cfg["max_steps"]
            metrics = {"train_loss": loss_sum}
            if step % cfg["validate_every"] == 0 or last:
                score = validate(pipe, scheduler, val, cfg)
                if not math.isfinite(score):
                    raise FloatingPointError("Non-finite validation loss")
                metrics["val_loss"] = score
                if rank_adapters:
                    folder = out / "candidates" / str(step)
                    export(pipe, folder)
                    candidates.append((step, score, folder))
                if score < best:
                    export(pipe, out / "best")
                    best = score
            history.append(dict(step=step, **metrics))
            if step % cfg["log_every"] == 0 or "val_loss" in metrics or step == 1:
                print(step, metrics, flush=True)
                log.call("log_metrics", metrics, step=step)
            if step % cfg["checkpoint_every"] == 0 or last:
                checkpoint.save(latest, pipe.unet, opt, scaler, step, signature, history, best)
                (out / "history.json").write_text(json.dumps(history))
        export(pipe, out / "final")
        plot(history, out)
        for file in ("history.json", "loss.png", "best/pytorch_lora_weights.safetensors"):
            log.call("log_artifact", str(out / file))
        if rank_adapters:
            # Release the training models before loading inference and CLIP.
            del pipe, opt, scheduler, params, stream, loss
            gc.collect()
            torch.cuda.empty_cache()
            from src.tuning.selection import select
            return select(cfg, out, candidates, log)["selection_score"]
        return history[-1]["val_loss"]
