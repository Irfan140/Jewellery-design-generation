import argparse
from pathlib import Path

from src.utils.config import DEFAULT_CONFIG, load

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--adapter", default="outputs/best")
    parser.add_argument("--output", default="outputs/evaluation")
    parser.add_argument("--strength", type=float, default=1.0)
    parser.add_argument("--prompt", action="append")
    args = parser.parse_args()
    from src.evaluation.samples import compare
    cfg = load(args.config)
    cfg["evaluation"]["strength"] = args.strength
    compare(cfg, args.adapter, Path(args.output), args.prompt or cfg["evaluation"]["prompts"])
