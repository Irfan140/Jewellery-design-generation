import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace as NS
from unittest.mock import patch

import torch
from PIL import Image

from src.data.dataset import split
from src.training import trainer
from src.utils.config import load


class TinyUNet(torch.nn.Module):
    device = torch.device("cpu")

    def __init__(self):
        super().__init__()
        self.weight = torch.nn.Parameter(torch.randn(()))

    def forward(self, x, t, context):
        return NS(sample=x * self.weight)


def tiny_model(config):
    def encode(images):
        return NS(latent_dist=NS(sample=lambda generator: images))

    def tokenize(texts, **kwargs):
        return NS(input_ids=torch.zeros(len(texts), 1))
    tokenize.model_max_length = 1
    pipe = NS(unet=TinyUNet(), tokenizer=tokenize, text_encoder=lambda ids: (ids,),
              vae=NS(encode=encode, config=NS(scaling_factor=1)))
    noise = NS(config=NS(num_train_timesteps=10, prediction_type="epsilon"),
               add_noise=lambda x, noise, t: x + noise)
    return pipe, noise


class PipelineTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.cfg = load()
        self.cfg["data"].update(root=str(self.root), resolution=8, workers=0, validation_fraction=.2)
        self.cfg["mlflow"]["enabled"] = False
        self.cfg.update(max_steps=4, gradient_accumulation=2, validate_every=2, checkpoint_every=2)
        rows = []
        for i in range(8):
            name = f"{i}.png"
            Image.new("RGB", (8, 8), (i*30, 0, 0)).save(self.root / name)
            rows.append(json.dumps(dict(file_name=name, text="earrings")))
        self.metadata = self.root / "metadata.jsonl"
        self.metadata.write_text("\n".join(rows))

    def test_split(self):
        train, val = split(self.cfg, verify=True)
        self.assertEqual((train, val), split(self.cfg))
        self.assertEqual(len(train), 6)
        self.assertFalse(any(row in train for row in val))
        with self.metadata.open("a") as f:
            f.write("\n"+self.metadata.read_text().splitlines()[0])
        with self.assertRaises(ValueError):
            split(self.cfg)

    def test_resume(self):
        data = split(self.cfg)
        def run(folder, steps, resume=None):
            self.cfg.update(output_dir=str(self.root / folder), max_steps=steps)
            trainer.fit(self.cfg, *data, resume=resume)
            return self.root / folder / "latest.pt"

        def fake_export(pipe, path):
            path.mkdir(exist_ok=True)

        scaler = torch.amp.GradScaler("cpu", enabled=False)
        with patch.object(trainer, "build", tiny_model), patch.object(trainer, "export", fake_export), \
             patch.object(trainer, "plot"), patch.object(trainer, "require_gpu"), \
             patch("torch.amp.GradScaler", return_value=scaler):
            full = run("full", 4)
            half = run("half", 2)
            resumed = run("resumed", 4, half)
            for key in ("history", "params", "signature"):
                self.assertEqual(torch.load(full, weights_only=True)[key],
                                 torch.load(resumed, weights_only=True)[key])
            self.cfg["seed"] += 1
            with self.assertRaises(ValueError):
                run("mismatch", 4, half)
