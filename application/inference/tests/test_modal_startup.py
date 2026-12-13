import importlib.util
import os
import unittest
from pathlib import Path
from unittest.mock import patch


@unittest.skipUnless(importlib.util.find_spec("modal"), "requires deploy extra")
class ModalStartupTest(unittest.TestCase):
    def test_container_import_without_repository(self):
        source = Path(__file__).resolve().parents[1] / "modal_app.py"
        remote = "/root/modal_app.py"
        namespace = {"__file__": remote, "__name__": "modal_app"}
        with patch("modal.is_local", return_value=False), \
             patch("app.models.pipeline.verify_weights") as verify, \
             patch.dict(os.environ, {"INFERENCE_API_KEY": "x" * 32}):
            exec(compile(source.read_text(), remote, "exec"), namespace)
            api = namespace["web"].local()
            self.assertEqual(api.state.settings.mode, "live")
            self.assertIn("/health", api.openapi()["paths"])
            engine = namespace["worker"]()
            self.assertEqual(str(engine.settings.weights), "/models/pytorch_lora_weights.safetensors")
            verify.assert_not_called()
