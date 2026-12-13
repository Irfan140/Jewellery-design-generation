from src.data.dataset import split
from src.utils.config import arguments


if __name__ == "__main__":
    config, args = arguments()
    train, validation = split(config, verify=args.check)
    print(f"{len(train)} train, {len(validation)} validation", flush=True)
    if not args.check:
        from src.training.trainer import fit
        fit(config, train, validation, args.resume)
