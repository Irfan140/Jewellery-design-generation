import csv
import gc
import hashlib
import json
from copy import deepcopy
from pathlib import Path

import optuna
import torch
from sqlalchemy.pool import NullPool

from src.data.dataset import split
from src.training.trainer import fit
from src.utils.config import apply_params


def parameters(trial, settings):
    rank = trial.suggest_categorical("rank", settings["ranks"])
    ratio = trial.suggest_categorical("alpha_ratio", settings["alpha_ratios"])
    alpha = rank * ratio
    if alpha <= 0 or not float(alpha).is_integer():
        raise ValueError("Rank times alpha ratio must be a positive integer")
    return dict(rank=rank, alpha=int(alpha),
                gradient_accumulation=trial.suggest_categorical(
                    "gradient_accumulation", settings["accumulation"]),
                learning_rate=trial.suggest_float(
                    "learning_rate", settings["min_lr"], settings["max_lr"], log=True))


def study_signature(cfg, train, val):
    settings = deepcopy(cfg)
    for key in ("output_dir", "mlflow"):
        settings.pop(key, None)
    settings["data"].pop("root")
    settings["tuning"].pop("trials")
    return hashlib.sha256(json.dumps([settings, train, val], sort_keys=True).encode()).hexdigest()


def tune(cfg):
    settings = cfg["tuning"]
    out = Path(cfg["output_dir"]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    train, val = split(cfg)
    signature = study_signature(cfg, train, val)
    storage = optuna.storages.RDBStorage(
        f"sqlite:///{out / 'study.db'}", engine_kwargs={"poolclass": NullPool})
    study = optuna.create_study(direction="maximize", study_name="ringfir-clip-v1",
        sampler=optuna.samplers.TPESampler(seed=cfg["seed"], n_startup_trials=3),
        storage=storage, load_if_exists=True)
    if study.user_attrs.get("signature", signature) != signature:
        raise ValueError("Changed study settings or dataset. Choose a new output directory.")
    study.set_user_attr("signature", signature)
    if not study.trials:
        rank = cfg["model"]["rank"]
        reference = dict(rank=rank, alpha_ratio=cfg["model"].get("alpha", rank)/rank,
                         learning_rate=cfg["learning_rate"],
                         gradient_accumulation=cfg["gradient_accumulation"])
        if (rank in settings["ranks"] and reference["alpha_ratio"] in settings["alpha_ratios"]
                and reference["gradient_accumulation"] in settings["accumulation"]
                and settings["min_lr"] <= cfg["learning_rate"] <= settings["max_lr"]):
            study.enqueue_trial(reference)

    def objective(trial):
        # Trial-specific seeds avoid replaying startup samples after restarting SQLite.
        study.sampler = optuna.samplers.TPESampler(seed=cfg["seed"] + trial.number, n_startup_trials=3)
        run = deepcopy(cfg)
        folder = out / f"trial-{trial.number}"
        run.update(output_dir=str(folder), max_steps=settings["steps"],
                   validate_every=settings["validate_every"])
        params = parameters(trial, settings)
        apply_params(run, params)
        trial.set_user_attr("training", params)
        value = fit(run, train, val, name=f"trial-{trial.number}")
        winner = json.loads((folder / "selection.json").read_text())["winner"]
        trial.set_user_attr("winner", winner)
        return value

    def cleanup(study, trial):
        gc.collect()
        torch.cuda.empty_cache()
        complete = study.get_trials(states=(optuna.trial.TrialState.COMPLETE,))
        if complete:
            best = study.best_trial
            result = dict(**best.user_attrs["training"], trial=best.number,
                          screening_step=best.user_attrs["winner"]["step"])
            (out / "best_params.json").write_text(json.dumps(result, indent=2))
            table = [dict(trial=t.number, **t.user_attrs["training"], **t.user_attrs["winner"])
                     for t in complete]
            with (out / "trials.csv").open("w", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=table[0])
                writer.writeheader()
                writer.writerows(table)
    if settings["trials"] < 1:
        raise ValueError("Request at least one trial")
    study.optimize(objective, n_trials=settings["trials"], callbacks=[cleanup],
                   catch=(torch.cuda.OutOfMemoryError, FloatingPointError))
    if not study.get_trials(states=(optuna.trial.TrialState.COMPLETE,)):
        raise RuntimeError("No trial completed. Check GPU memory and training logs.")
    print("Selected settings", (out / "best_params.json").read_text())
