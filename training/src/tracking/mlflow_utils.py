from pathlib import Path
import os
import warnings
from contextlib import contextmanager

import yaml


class Tracker:
    def __init__(self):
        self.client = None

    def call(self, method, *args, **kwargs):
        if self.client:
            try:
                getattr(self.client, method)(*args, **kwargs)
            except Exception as exc:
                warnings.warn(f"MLflow {method} failed ({type(exc).__name__}). Local outputs retained.")


@contextmanager
def tracking(cfg, out, name):
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    (out / "config.yaml").write_text(yaml.safe_dump(cfg))
    log = Tracker()
    if cfg["mlflow"]["enabled"]:
        import mlflow
        uri = os.getenv("MLFLOW_TRACKING_URI") or "sqlite:///" + str((out / "mlflow.db").resolve())
        mlflow.set_tracking_uri(uri)
        mlflow.set_experiment(cfg["mlflow"]["experiment_name"])
        mlflow.start_run(run_name=name)
        log.client = mlflow
    try:
        log.call("log_params", dict(base=cfg["model"]["base"], rank=cfg["model"]["rank"],
                 alpha=cfg["model"].get("alpha", cfg["model"]["rank"]),
                 effective_batch=cfg["batch_size"] * cfg["gradient_accumulation"],
                 learning_rate=cfg["learning_rate"], seed=cfg["seed"],
                 batch_size=cfg["batch_size"], accumulation=cfg["gradient_accumulation"],
                 max_steps=cfg["max_steps"], resolution=cfg["data"]["resolution"]))
        log.call("log_artifact", str(out / "config.yaml"))
        yield log
    except BaseException:
        log.call("end_run", status="FAILED")
        raise
    else:
        log.call("end_run")
