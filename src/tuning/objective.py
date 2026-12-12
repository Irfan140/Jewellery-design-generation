import gc
import json
from copy import deepcopy
from pathlib import Path

import optuna
import torch

from src.data.dataset import split
from src.training.trainer import fit


def tune(cfg):
    settings = cfg["tuning"]
    out = Path(cfg["output_dir"]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    train, val = split(cfg)

    def objective(trial):
        run = deepcopy(cfg)
        run["output_dir"] = str(out / f"trial-{trial.number}")
        run["max_steps"] = settings["steps"]
        run["learning_rate"] = trial.suggest_float(
            "learning_rate", settings["min_lr"], settings["max_lr"], log=True)
        return fit(run, train, val, name=f"trial-{trial.number}")

    def cleanup(study, trial):
        gc.collect()
        torch.cuda.empty_cache()
        if study.get_trials(states=(optuna.trial.TrialState.COMPLETE,)):
            (out / "best_params.json").write_text(json.dumps(study.best_params))

    study = optuna.create_study(direction="minimize", study_name="ringfir-lr",
        sampler=optuna.samplers.TPESampler(seed=cfg["seed"]),
        storage=f"sqlite:///{out / 'study.db'}", load_if_exists=True)
    study.optimize(objective, n_trials=settings["trials"], callbacks=[cleanup])
