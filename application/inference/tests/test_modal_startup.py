import importlib.util
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch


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
            verify.assert_not_called()
            hub = Mock()
            hub.hf_hub_download.return_value = "/cache/snapshot/pytorch_lora_weights.safetensors"
            with patch.dict(sys.modules, {"huggingface_hub": hub}):
                engine = namespace["worker"]()
                self.assertIs(namespace["worker"](), engine)
            hub.hf_hub_download.assert_called_once_with(
                repo_id="Irfan140/JDG-SD15-LoRA",
                filename="pytorch_lora_weights.safetensors",
                revision="a3a21053e274b62330604ffdc917cf8228d13bb6",
                token=False,
            )
            self.assertEqual(engine.settings.weights, Path(hub.hf_hub_download.return_value))
            verify.assert_called_once_with(engine.settings.weights)

    def test_worker_rejects_corrupt_download(self):
        hub = Mock()
        with tempfile.TemporaryDirectory() as tmp, patch("modal.is_local", return_value=False), \
             patch.dict(sys.modules, {"huggingface_hub": hub}):
            import modal_app
            path = Path(tmp) / "pytorch_lora_weights.safetensors"
            path.write_bytes(b"invalid")
            hub.hf_hub_download.return_value = str(path)
            with self.assertRaisesRegex(ValueError, "verified Original"):
                modal_app.worker()
