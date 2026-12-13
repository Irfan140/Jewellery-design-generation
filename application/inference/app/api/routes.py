import secrets
from time import monotonic

from fastapi import APIRouter, Depends, HTTPException, Request

from app.core.config import BASE, SHA256
from app.core.security import authenticate
from app.models.pipeline import Filtered, GPUUnavailable
from app.schemas.generation import MAX_SEED, Design, Generation, Result
from app.services.generation import Busy
from app.services.storage import data_url
from app.utils.logger import event

router = APIRouter()
protected = [Depends(authenticate)]


@router.get("/")
def index():
    return {"service": "RingFIR Inference", "health": "/health", "docs": "/docs"}


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/v1/model", dependencies=protected)
def model(request: Request):
    settings = request.app.state.settings
    return dict(mode=settings.mode, base=BASE, adapter="original_1200", sha256=SHA256,
                max_images=settings.max_images, timeout_seconds=settings.timeout,
                defaults=Generation(prompt="example").model_dump(exclude={"prompt"}))


@router.post("/v1/generate", dependencies=protected)
def generate(payload: Generation, request: Request) -> Result:
    state = request.app.state
    if payload.num_images > state.settings.max_images:
        raise HTTPException(422, "Image count exceeds configured limit")
    start = monotonic()
    seed = payload.seed if payload.seed is not None else secrets.randbits(32)
    seeds = [(seed + i) & MAX_SEED for i in range(payload.num_images)]
    try:
        pngs = state.generate(payload, seeds)
        designs = [Design(seed=s, url=data_url(p)) for s, p in zip(seeds, pngs, strict=True)]
    except GPUUnavailable:
        event("gpu_unavailable", elapsed=round(monotonic() - start, 4))
        raise HTTPException(503, "GPU unavailable. Try a single image later.")
    except Busy:
        raise HTTPException(503, "Generator busy", headers={"Retry-After": "5"})
    except Filtered:
        raise HTTPException(422, "Generation filtered")
    except TimeoutError:
        event("generation_timeout", elapsed=round(monotonic() - start, 4))
        raise HTTPException(504, "Generation timed out")
    except Exception as exc:
        event("generation_failed", error=type(exc).__name__)
        raise HTTPException(500, "Generation failed") from None
    elapsed = round(monotonic() - start, 4)
    event("generated", mode=state.settings.mode, count=len(designs), seconds=elapsed)
    return Result(mode=state.settings.mode, generation_time=elapsed, seed=seed, images=designs)
