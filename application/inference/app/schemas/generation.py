from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MAX_SEED = 2**32 - 1


class Generation(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True,
                              allow_inf_nan=False)
    prompt: str = Field(min_length=1, max_length=500)
    negative_prompt: str = Field("", max_length=500)
    seed: int | None = Field(None, ge=0, le=MAX_SEED)
    strength: float = Field(0.8, ge=0, le=1.2)
    guidance_scale: float = Field(7.0, ge=1, le=15)
    steps: int = Field(25, ge=5, le=50)
    num_images: int = Field(1, ge=1, le=4)
    width: Literal[512] = 512
    height: Literal[512] = 512


class Design(BaseModel):
    seed: int
    url: str = Field(description="Inline PNG data URL")


class Result(BaseModel):
    success: Literal[True] = True
    mode: Literal["mock", "live"]
    generation_time: float
    seed: int
    images: list[Design]
