"""Measure serial requests with fixed settings. Live runs consume credits."""
import argparse
import json
from pathlib import Path
from statistics import mean
from time import perf_counter

from smoke import client


def benchmark(call, count, mode):
    payload = json.dumps({"prompt": "A pair of gold-tone hoops with a green heart on each hoop.",
                          "seed": 519, "num_images": 1}).encode()
    rows = []
    for i in range(count):
        start = perf_counter()
        result = call("/v1/generate", payload)
        elapsed = perf_counter() - start
        if result["mode"] != mode or len(result["images"]) != 1 or result["images"][0]["seed"] != 519:
            raise ValueError("Unexpected generation response")
        row = dict(request=i+1, server_seconds=result["generation_time"],
                   client_seconds=round(elapsed, 4))
        print(json.dumps(row), flush=True)
        rows.append(row)
    return dict(mode=mode, requests=rows,
                subsequent_mean_seconds=round(mean(r["server_seconds"] for r in rows[1:]), 4))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8000")
    parser.add_argument("--expect", choices=["mock", "live"], default="mock")
    parser.add_argument("--runs", type=int, choices=range(2, 11), default=3)
    args = parser.parse_args()
    report = benchmark(client(parser, args), args.runs, args.expect)
    path = Path("outputs") / f"benchmark-{args.expect}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report, indent=2))
    print("Subsequent mean (server seconds)", report["subsequent_mean_seconds"], path)
