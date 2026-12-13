import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import torch

from src.models.sd15 import portable_weights
from src.tuning.objective import tune
from src.tuning.selection import alignment
from src.utils.config import apply_params, load


class TuningTests(unittest.TestCase):
    def test_margin_and_loss(self):
        scores = alignment(torch.tensor([[.5, .2], [.3, .2], [.5, .2], [.3, .2]]), .07, .1)
        self.assertAlmostEqual(scores["clip_top1"], .5)
        self.assertAlmostEqual(scores["clip_margin"], .1)
        self.assertAlmostEqual(scores["selection_score"], .093)

    def test_scale_export_once(self):
        original = {"q.lora_A.weight": 3., "q.lora_B.weight": 2.}
        scaled = portable_weights(original, SimpleNamespace(lora_alpha=4, r=8))
        self.assertEqual(scaled, {"q.lora_A.weight": 3., "q.lora_B.weight": 1.})
        self.assertEqual(original["q.lora_B.weight"], 2.)

    def test_real_study_with_lightweight_trials(self):
        cfg = load()
        seen = []
        def fake_fit(run, *_args, **kwargs):
            folder = Path(run["output_dir"])
            folder.mkdir()
            seen.append(run)
            value = .9 if len(seen) == 2 else .1
            winner = {"step": 100, "selection_score": value, "val_loss": value}
            (folder/"selection.json").write_text(json.dumps({"winner": winner}))
            return value

        with tempfile.TemporaryDirectory() as tmp, patch("src.tuning.objective.split", return_value=([], [])), \
                patch("src.tuning.objective.fit", side_effect=fake_fit):
            cfg["output_dir"] = tmp
            tune(cfg)
            self.assertEqual(len(seen), 4)
            self.assertEqual(seen[0]["model"]["rank"], 8)
            self.assertEqual(seen[0]["model"]["alpha"], 8)
            self.assertEqual(seen[0]["gradient_accumulation"], 4)
            params = json.loads((Path(tmp)/"best_params.json").read_text())
            self.assertEqual(params["trial"], 1)
            fresh = load()
            apply_params(fresh, params)
            for field in ["model", "gradient_accumulation", "learning_rate", "selection"]:
                self.assertEqual(fresh[field], seen[1][field])
            self.assertEqual(fresh["max_steps"], 1200)
            cfg["tuning"]["trials"] = 1
            tune(cfg)
            self.assertEqual(len(seen), 5)
            cfg["selection"]["strength"] = .7
            with self.assertRaises(ValueError):
                tune(cfg)

    def test_clip_can_choose_earlier_checkpoint(self):
        from unittest.mock import MagicMock
        from PIL import Image
        from src.tuning.selection import select
        cfg = load()
        cfg['selection'].update(seeds=[4], prompts=['A', 'B'])
        models = MagicMock()
        clip = models.CLIPModel.from_pretrained.return_value.eval.return_value.to.return_value
        clip.side_effect = [SimpleNamespace(image_embeds=matrix, text_embeds=torch.eye(2))
                            for matrix in (torch.eye(2), torch.eye(2).flip(0))]
        pipeline = MagicMock()
        pipeline.return_value.images = [Image.new('RGB', (4,4))]
        with tempfile.TemporaryDirectory() as tmp, patch.dict('sys.modules', transformers=models), \
                patch('src.tuning.selection.load_pipeline', return_value=pipeline), \
                patch('src.tuning.selection.load_adapter'), patch('torch.Generator'):
            out = Path(tmp)
            candidates = []
            for step, loss in [(100,.08), (200,.06)]:
                folder = out / str(step)
                folder.mkdir()
                (folder/'weights').write_text(str(step))
                candidates.append((step, loss, folder))
            winner = select(cfg, out, candidates, MagicMock())
            self.assertEqual(winner['step'], 100)
            self.assertEqual((out/'selected/weights').read_text(), '100')
            self.assertEqual(pipeline.unload_lora_weights.call_count, 2)
