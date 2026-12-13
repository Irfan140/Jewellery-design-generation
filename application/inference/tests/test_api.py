import asyncio
import base64
import json
import os
import tempfile
from time import monotonic
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app
from app.models.pipeline import Filtered, render, verify_weights
from app.schemas.generation import Generation
from app.services.generation import Busy, LocalGenerator

KEY = "k" * 32


async def call(api, path, payload=None, key=KEY):
    body = json.dumps(payload).encode() if payload is not None else b""
    sent = []

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        sent.append(message)

    headers = [(b"content-type", b"application/json")]
    if key:
        headers.append((b"x-api-key", key.encode()))
    task = asyncio.create_task(api({"type": "http", "http_version": "1.1", "scheme": "http",
               "method": "POST" if payload is not None else "GET", "path": path,
               "headers": headers, "query_string": b""}, receive, send))
    # Poll on socket-restricted runners where worker threads cannot wake the loop.
    async with asyncio.timeout(5):
        while not task.done():
            await asyncio.sleep(0.005)
        await task
    return sent[0]["status"], json.loads(sent[-1]["body"])


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.api = create_app(Settings(api_key=KEY))

    def request(self, *args, **kwargs):
        return asyncio.run(call(self.api, *args, **kwargs))

    def test_auth(self):
        self.assertEqual(self.request("/health", key=None)[0], 200)
        self.assertEqual(self.request("/v1/model", key=None)[0], 401)
        self.assertEqual(self.request("/v1/generate", {"prompt": "hoops"}, key="bad")[0], 401)
        status, model = self.request("/v1/model")
        self.assertEqual(status, 200)
        self.assertEqual(model["defaults"]["strength"], 0.8)
        self.assertNotIn(KEY, str(model))

    def test_mock(self):
        body = {"prompt": "hoops", "seed": 0, "num_images": 4}
        status, result = self.request("/v1/generate", body)
        self.assertEqual(status, 200)
        self.assertEqual(result["mode"], "mock")
        images = result["images"]
        self.assertEqual([i["seed"] for i in images], list(range(4)))
        self.assertEqual(len({i["url"] for i in images}), 4)
        self.assertEqual(self.request("/v1/generate", body)[1]["images"], images)
        for image in images:
            raw = base64.b64decode(image["url"].split(",")[1], validate=True)
            self.assertEqual(raw[:8], b"\x89PNG\r\n\x1a\n")
            self.assertEqual(raw[16:24], (512).to_bytes(4, "big") * 2)

    def test_validation(self):
        for override in ({"prompt": " "}, {"seed": -1}, {"steps": 51}, {"width": 1024},
                         {"strength": 2}, {"num_images": 5}, {"path": "/tmp"}):
            self.assertEqual(self.request("/v1/generate", {"prompt": "x", **override})[0], 422)
        self.api = create_app(Settings(api_key=KEY, max_images=1))
        self.assertEqual(self.request("/v1/generate", {"prompt":"x","num_images":2})[0], 422)

    def test_errors(self):
        for exc, code in [(Busy(),503), (TimeoutError(),504), (Filtered(),422),
                          (RuntimeError(KEY),500)]:
            with patch.object(self.api.state, "generate", side_effect=exc):
                status, result = self.request("/v1/generate", {"prompt":"x"})
                self.assertEqual(status, code)
                self.assertNotIn(KEY, str(result))

    def test_key_required(self):
        with patch.dict(os.environ, {"INFERENCE_API_KEY": ""}):
            with self.assertRaises(ValidationError):
                Settings.load()

    def test_bad_weights(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder)/"invalid"
            file.write_bytes(b"invalid")
            with self.assertRaises(ValueError):
                verify_weights(file)

    def test_warm_worker_and_lock(self):
        engine = LocalGenerator(Settings(api_key=KEY, mode="live"))
        payload = Generation(prompt="hoops")
        with patch("app.services.generation.load_pipeline") as load, \
             patch("app.services.generation.render", return_value=[b"ok"]):
            with engine.lock, self.assertRaises(Busy):
                engine(payload, [1])
            engine(payload, [1])
            engine(payload, [2])
            load.assert_called_once()

    def test_live_parameters_and_filter(self):
        pipe = MagicMock()
        pipe.return_value.nsfw_content_detected = [False]
        payload = Generation(prompt="jhumkas", negative_prompt="blur", strength=0.7)
        fake_torch = MagicMock()
        with patch.dict("sys.modules", {"torch": fake_torch}), \
             patch("app.models.pipeline.encode_png", return_value=b"png"):
            self.assertEqual(render(pipe, payload, [137], monotonic()+10), [b"png"])
            pipe.set_adapters.assert_called_once_with("original_1200", adapter_weights=0.7)
            fake_torch.Generator.return_value.manual_seed.assert_called_once_with(137)
            kwargs = pipe.call_args.kwargs
            self.assertEqual(kwargs["negative_prompt"], "blur")
            self.assertEqual(kwargs["num_inference_steps"], 25)
            self.assertEqual(kwargs["guidance_scale"], 7.0)
            pipe.return_value.nsfw_content_detected = [True]
            with self.assertRaises(Filtered):
                render(pipe, payload, [137], monotonic()+10)
            with self.assertRaises(TimeoutError):
                render(pipe, payload, [137], monotonic()-1)

    def test_root(self):
        status, info = self.request("/", key=None)
        self.assertEqual(status, 200)
        self.assertEqual(info["health"], "/health")

    def test_oom_releases_model(self):
        import types
        class FakeOOM(RuntimeError):
            pass
        torch = types.SimpleNamespace(cuda=types.SimpleNamespace(OutOfMemoryError=FakeOOM))
        engine = LocalGenerator(Settings(api_key=KEY, mode="live"))
        engine.pipe = object()
        self.api.state.generate = engine
        with patch.dict("sys.modules", {"torch": torch}), \
             patch("app.services.generation.render", side_effect=FakeOOM(KEY)):
            status, result = self.request("/v1/generate", {"prompt": "x"})
        self.assertEqual(status, 503)
        self.assertNotIn(KEY, str(result))
        self.assertIsNone(engine.pipe)
        self.assertFalse(engine.lock.locked())

    def test_adapter_registration(self):
        from app.models.pipeline import attach_adapter
        pipe = MagicMock()
        pipe.unet.peft_config = {"original_1200": object()}
        state = {"unet.attn.lora.down.weight": object()}
        pipe.lora_state_dict.return_value = state, None
        attach_adapter(pipe, Path("model/test.safetensors"))
        pipe.load_lora_into_unet.assert_called_once_with(
            state, network_alphas=None, unet=pipe.unet, adapter_name="original_1200")
        pipe.lora_state_dict.return_value = {"text_encoder.bad": 1}, None
        with self.assertRaises(ValueError):
            attach_adapter(pipe, Path("model/test.safetensors"))

    def test_benchmark(self):
        from benchmark import benchmark
        def post(path, body):
            status, result = self.request(path, json.loads(body))
            self.assertEqual(status, 200)
            return result
        report = benchmark(post, 3, "mock")
        self.assertEqual(len(report["requests"]), 3)
        self.assertNotIn("base64", str(report))
