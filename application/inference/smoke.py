"""Check a running local or deployed API and save one sample for inspection."""
import argparse
import base64
import json
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from app.core.config import Settings


def client(parser, args):
    url = urlsplit(args.url)
    if url.scheme != "https" and url.hostname not in {"127.0.0.1", "localhost"}:
        parser.error("Use HTTPS for remote inference")
    headers = {"X-API-Key": Settings.load().api_key.get_secret_value(),
               "Content-Type": "application/json"}

    def call(path, data=None):
        req = Request(args.url.rstrip("/") + path, data=data, headers=headers)
        with urlopen(req, timeout=155) as res:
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
