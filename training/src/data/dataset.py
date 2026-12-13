import json
import random
from pathlib import Path

from PIL import Image


def split(cfg, verify=False):
    data = cfg["data"]
    root = Path(data["root"]).resolve()
    rows, seen = [], set()
    for line in (root / "metadata.jsonl").read_text().splitlines():
        row = json.loads(line)
        path = (root / row["file_name"]).resolve()
        if not path.is_relative_to(root) or not path.is_file() or path in seen:
            raise ValueError(f"Missing, external or repeated image: {path}")
        if not isinstance(row["text"], str) or not row["text"].strip():
            raise ValueError(f"Empty caption: {path}")
        if verify:
            with Image.open(path) as image:
                image.load()
                if image.width != image.height:
                    raise ValueError(f"Expected square RingFIR image: {path}")
        seen.add(path)
        rows.append(row)
    random.Random(cfg["seed"]).shuffle(rows)
    count = round(len(rows) * data["validation_fraction"])
    if not 0 < count < len(rows):
        raise ValueError("Both train and validation splits need examples")
    return rows[count:], rows[:count]


class Pairs:
    def __init__(self, rows, data):
        self.rows, self.data = rows, data

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, idx):
        import numpy as np
        import torch
        row = self.rows[idx]
        size = self.data["resolution"]
        with Image.open(Path(self.data["root"]) / row["file_name"]) as im:
            rgb = im.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
            pixels = torch.from_numpy(np.array(rgb)).permute(2, 0, 1).float()
        return pixels / 127.5 - 1, row["text"]
