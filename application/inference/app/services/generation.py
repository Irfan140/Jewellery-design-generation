from pathlib import Path
from threading import Lock
from time import monotonic

from app.core.config import EngineSettings
from app.models.pipeline import GPUUnavailable, load_pipeline, render
from app.utils.logger import event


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
            start = monotonic()
            deadline = start + self.settings.timeout
            cold = self.pipe is None
            if cold:
                self.pipe = load_pipeline(self.settings.weights)
            ready = monotonic()
            images = render(self.pipe, request, seeds, deadline)
            end = monotonic()
            event("gpu_generation", cold=cold, load_seconds=round(ready-start, 4),
                  render_seconds=round(end-ready, 4), count=len(images), steps=request.steps)
            return images
        except TimeoutError:
            self.pipe = None
            raise
        except (RuntimeError, MemoryError) as exc:
            self.pipe = None
            # Keep torch optional for mock-only installations.
            import torch
            if isinstance(exc, (MemoryError, torch.cuda.OutOfMemoryError)):
                event("gpu_memory_exhausted")
                raise GPUUnavailable("Insufficient GPU memory") from None
            raise
        finally:
            self.lock.release()
