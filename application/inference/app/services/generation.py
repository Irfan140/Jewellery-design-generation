from pathlib import Path
from threading import Lock
from time import monotonic

from app.core.config import EngineSettings
from app.models.pipeline import load_pipeline, render


class Busy(Exception):
    pass


class LocalGenerator:
    def __init__(self, settings: EngineSettings):
        self.settings = settings
        self.lock = Lock()
        self.pipe = None

    def __call__(self, request, seeds):
        if self.settings.mode == "mock":
            fixtures = sorted((Path(__file__).resolve().parents[1] / "fixtures").glob("*.png"))
            return [fixtures[s % len(fixtures)].read_bytes() for s in seeds]

        # Adapter strength is shared mutable state. Only one job may use a pipeline.
        if not self.lock.acquire(blocking=False):
            raise Busy
        try:
            deadline = monotonic() + self.settings.timeout
            if self.pipe is None:
                self.pipe = load_pipeline(self.settings.weights)
            return render(self.pipe, request, seeds, deadline)
        except (TimeoutError, RuntimeError):
            # Discard scheduler state after an interrupted run or CUDA failure.
            self.pipe = None
            raise
        finally:
            self.lock.release()
