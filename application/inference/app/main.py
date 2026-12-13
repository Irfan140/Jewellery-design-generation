from fastapi import FastAPI

from app.api.routes import router
from app.core.config import Settings
from app.services.generation import LocalGenerator


def create_app(settings=None, generator=None):
    api = FastAPI(title="RingFIR Inference", version="0.1.0", swagger_ui_parameters={"persistAuthorization": False})
    api.state.settings = settings or Settings.load()
    api.state.generate = generator or LocalGenerator(api.state.settings)
    api.include_router(router)
    return api
