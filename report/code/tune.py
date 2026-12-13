from src.utils.config import arguments

if __name__ == "__main__":
    cfg, _ = arguments(tuning=True)
    from src.tuning.objective import tune
    tune(cfg)
