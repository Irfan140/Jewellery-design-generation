import json
import logging

logger = logging.getLogger("uvicorn.error")


def event(name, **fields):
    logger.info(json.dumps({"event": name, **fields}))
