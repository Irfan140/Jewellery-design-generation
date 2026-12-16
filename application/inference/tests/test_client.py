import argparse
import io
import os
import unittest
from contextlib import redirect_stderr
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from unittest.mock import patch
from urllib.error import HTTPError

from smoke import client, trusted_origin


ORIGIN = "https://jdg--web.us-east.modal.run"


class ClientTests(unittest.TestCase):
    @patch.dict(os.environ, INFERENCE_URL=ORIGIN)
    def test_trusted_origins(self):
        for origin in ("http://localhost:8000", "http://127.0.0.1:8231", ORIGIN):
            self.assertEqual(trusted_origin(origin + "/"), origin)

    @patch.dict(os.environ, INFERENCE_URL=ORIGIN)
    def test_reject_before_loading_key(self):
        with patch("smoke.Settings.load") as load, redirect_stderr(io.StringIO()):
            for url in ("https://other.modal.run", "https://modal.com", ORIGIN + ".example",
                        ORIGIN + "/path", ORIGIN + "?x", ORIGIN + "#fragment",
                        ORIGIN + ":443", "http://localhost@other.example",
                        "https://localhost.example", "http://127.0.0.1:65536",
                        ORIGIN.replace("https:", "http:")):
                with self.subTest(url=url), self.assertRaises(SystemExit):
                    client(argparse.ArgumentParser(), argparse.Namespace(url=url))
            load.assert_not_called()

    def test_remote_requires_valid_configuration(self):
        for config in ("", "https://other.example", "https://user@x.modal.run"):
            with patch.dict(os.environ, INFERENCE_URL=config), self.assertRaises(ValueError):
                trusted_origin(config or ORIGIN)

    @patch.dict(os.environ, INFERENCE_API_KEY="a" * 32, INFERENCE_MODE="mock")
    def test_redirect_never_reaches_second_path(self):
        requests = []

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                requests.append((self.path, self.headers.get("X-API-Key")))
                self.send_response(302 if self.path == "/v1/model" else 403)
                self.send_header("Location", "/unexpected")
                self.end_headers()

            def log_message(self, *args):
                pass

        with HTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = Thread(target=server.serve_forever, args=(0.01,))
            thread.start()
            try:
                args = argparse.Namespace(url=f"http://127.0.0.1:{server.server_port}", expect="mock")
                with self.assertRaises(HTTPError) as error:
                    client(argparse.ArgumentParser(), args)
                self.assertEqual(error.exception.code, 302)
                error.exception.close()
                self.assertEqual(requests, [("/v1/model", "a" * 32)])
            finally:
                server.shutdown()
                thread.join()
