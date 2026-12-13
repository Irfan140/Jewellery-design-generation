"""Run from the project root with the original data/ folder and Pillow."""
import collections
import hashlib
import json
from pathlib import Path
import random

from PIL import Image


def digest(path):
    with Image.open(path) as image:
        assert image.size == (512, 512)
        rgba = image.convert("RGBA")
    white = Image.new("RGB", rgba.size, "white")
    white.paste(rgba, mask=rgba.getchannel("A"))
    return hashlib.sha256(white.tobytes()).digest()


raw = Path("data/RingFIR")
clean = Path("data/ringfir_captioned")
original = {p.name: digest(p) for p in raw.glob("*/*.png")}
retained = {p.name: digest(p) for p in (clean / "images").glob("*.png")}
assert set(original.values()) == set(retained.values())
assert all(original[name] == h for name, h in retained.items())
print("Raw, distinct rendered, cleaned", len(original), len(set(original.values())), len(retained))
rows = [json.loads(line) for line in (clean / "metadata.jsonl").read_text().splitlines()]
assert len(rows) == len(retained)
assert {r['file_name'] for r in rows} == {'images/' + name for name in retained}
texts = [row["text"] for row in rows]
counts = collections.Counter(texts)
print("Distinct, repeated, maximum frequency", len(counts), sum(n>1 for n in counts.values()), max(counts.values()))
random.Random(42).shuffle(texts)
n = round(0.05 * len(texts))
training = set(texts[n:])
for k in (n, 24):
    print("Validation rows, overlap with training captions", k, sum(x in training for x in texts[:k]))
