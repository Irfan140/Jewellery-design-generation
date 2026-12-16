"""Check a running local or deployed API and save one sample for inspection."""
import argparse
import base64
import json
import os
import re
from pathlib import Path
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from dotenv import dotenv_values

from app.core.config import ROOT, Settings


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def trusted_origin(value):
    origin = value.removesuffix("/")
    local = re.fullmatch(r"https?://(?:localhost|127\.0\.0\.1)(?::([0-9]{1,5}))?", origin)
    if local and 1 <= int(local[1] or 80) <= 65535:
        return origin
    configured = os.environ.get("INFERENCE_URL")
    if configured is None:
        configured = dotenv_values(ROOT / ".env").get("INFERENCE_URL")
    if (origin == (configured or "").removesuffix("/")
            and re.fullmatch(r"https://(?:[a-z0-9-]+\.)+modal\.run", origin)):
        return origin
    raise ValueError("Use localhost, 127.0.0.1 or the exact HTTPS Modal origin configured in INFERENCE_URL")


def client(parser, args):
    try:
        origin = trusted_origin(args.url)
    except ValueError as exc:
        parser.error(str(exc))
    opener = build_opener(NoRedirects(), ProxyHandler({}))
    key = Settings.load().api_key.get_secret_value()

    def call(path, data=None):
        req = Request(origin + path, data=data, headers={"Content-Type": "application/json"})
        req.add_unredirected_header("X-API-Key", key)
        with opener.open(req, timeout=155) as res:
            return json.load(res)

    if call("/v1/model")["mode"] != args.expect:
        raise SystemExit("Unexpected inference mode. Generation skipped.")
    return call


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8000")
    parser.add_argument("--expect", choices=["mock","live"], default="mock")
    args = parser.parse_args()
    call = client(parser, args)
    payload = {"prompt": "A pair of gold-tone hoops with a green heart on each hoop.", "seed": 519}
    result = call("/v1/generate", json.dumps(payload).encode())
    img = result["images"][0]
    png = base64.b64decode(img["url"].removeprefix("data:image/png;base64,"), validate=True)
    if not png.startswith(b"\x89PNG\r\n\x1a\n") or img["seed"] != 519:
        raise ValueError("Unexpected generation response")
    target = Path("outputs") / (args.expect + "-519.png")
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(png)
    print(result["mode"], result["generation_time"], "seconds", target)


if __name__ == "__main__":
    main()
