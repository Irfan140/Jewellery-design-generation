import os
from pathlib import Path
from typing import Literal

from dotenv import dotenv_values
from pydantic import BaseModel, Field, SecretStr, field_validator

ROOT = Path(__file__).resolve().parents[2]
BASE = "stable-diffusion-v1-5/stable-diffusion-v1-5"
SHA256 = "345c0ff984c715c75d4abc5a2ff1cafbec218ec8437fb7c295fb51697cd6fef2"
DEFAULT_PATH = "../../data/original_1200/pytorch_lora_weights.safetensors"


def inference_env():
    profile = os.environ.get("INFERENCE_ENV", "development")
    if profile not in ("development", "production"):
        raise ValueError("INFERENCE_ENV must be development or production")
    return {**dotenv_values(ROOT / f".env.{profile}"), **os.environ}


class EngineSettings(BaseModel, frozen=True, hide_input_in_errors=True):
    mode: Literal["mock", "live"] = "mock"
    max_images: int = Field(4, ge=1, le=4)
    timeout: int = Field(120, ge=1, le=140)
    weights: Path = ROOT / DEFAULT_PATH


class Settings(EngineSettings):
    api_key: SecretStr

    @field_validator("api_key")
    @classmethod
    def validate_key(cls, key: SecretStr):
        raw = key.get_secret_value()
        if len(raw) < 32 or not raw.isascii() or not raw.isprintable() or " " in raw:
            raise ValueError("Set INFERENCE_API_KEY to at least 32 printable ASCII characters without spaces")
        return key

    @classmethod
    def load(cls):
        env = inference_env()
        return cls(api_key=env.get("INFERENCE_API_KEY") or "",
                   mode=env.get("INFERENCE_MODE", "mock"),
                   max_images=env.get("INFERENCE_MAX_IMAGES", 4),
                   timeout=env.get("INFERENCE_TIMEOUT_SECONDS", 120),
                   weights=ROOT / env.get("LORA_PATH", DEFAULT_PATH))
