import argparse
import os
from pathlib import Path

import yaml


def load(path="configs/train.yaml"):
    path = Path(path)
    config = yaml.safe_load(path.read_text())
    for key in ("model", "data"):
        config[key] = yaml.safe_load((path.parent / config[key + "_config"]).read_text())
    return config


def arguments(tuning=False):
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", default="configs/train.yaml")
    parser.add_argument("--data")
    parser.add_argument("--output")
    parser.add_argument("--steps", type=int)
    parser.add_argument("--lr", type=float)
    parser.add_argument("--no-mlflow", action="store_true")
    if tuning:
        parser.add_argument("--trials", type=int)
    else:
        parser.add_argument("--resume")
        parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    cfg = load(args.config)
    cfg["data"]["root"] = args.data or os.getenv("RINGFIR_ROOT") or cfg["data"]["root"]
    cfg["output_dir"] = args.output or cfg["output_dir"]
    if args.no_mlflow:
        cfg["mlflow"]["enabled"] = False
    if args.lr is not None:
        cfg["learning_rate"] = args.lr
    if args.steps is not None:
        if tuning:
            cfg["tuning"]["steps"] = args.steps
        else:
            cfg["max_steps"] = args.steps
    if tuning and args.trials is not None:
        cfg["tuning"]["trials"] = args.trials
    return cfg, args
