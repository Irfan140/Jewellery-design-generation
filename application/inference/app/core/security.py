from secrets import compare_digest

from fastapi import HTTPException, Request, Security
from fastapi.security import APIKeyHeader

header = APIKeyHeader(name="X-API-Key", auto_error=False)


def authenticate(request: Request, key: str | None = Security(header)):
    expected = request.app.state.settings.api_key.get_secret_value()
    if not key or not compare_digest(key.encode(), expected.encode()):
        raise HTTPException(401, "Invalid API key")
