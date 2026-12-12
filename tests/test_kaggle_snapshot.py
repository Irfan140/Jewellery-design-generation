import ast
import base64
import io
import json
from pathlib import Path
import unittest
import zipfile


class KaggleSnapshotTest(unittest.TestCase):
    def test_default_checker_and_current_sources(self):
        notebook = json.loads(Path("kaggle/kaggle_train.ipynb").read_text())
        source = "".join(notebook["cells"][2]["source"])
        snapshot = next(node.value.value for node in ast.parse(source).body
                        if isinstance(node, ast.Assign)
                        and getattr(node.targets[0], "id", None) == "snapshot")
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(snapshot))) as archive:
            for path in ("src/models/sd15.py", "src/evaluation/samples.py"):
                self.assertEqual(archive.read(path), Path(path).read_bytes())
            loader = ast.parse(archive.read("src/models/sd15.py"))
            calls = [node for node in ast.walk(loader) if isinstance(node, ast.Call)
                     and ast.unparse(node.func) == "StableDiffusionPipeline.from_pretrained"]
            self.assertEqual(len(calls), 1)
            self.assertNotIn("safety_checker", [kw.arg for kw in calls[0].keywords])
