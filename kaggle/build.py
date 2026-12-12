"""Build the notebook snapshot and optional Kaggle dataset from the project root."""
import base64
import io
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED


def dataset(root):
    rows = [json.loads(s) for s in (root / "metadata.jsonl").read_text().splitlines()]
    with ZipFile("kaggle/ringfir_training.zip", "w", ZIP_STORED) as archive:
        archive.write(root / "metadata.jsonl", "metadata.jsonl")
        for row in rows:
            archive.write(root / row["file_name"], row["file_name"])


def bundle():
    buffer = io.BytesIO()
    with ZipFile(buffer, "w", ZIP_DEFLATED) as archive:
        for pattern in ("src/**/*.py", "configs/*.yaml", "requirements.txt",
                        "train.py", "evaluate.py", "tune.py"):
            for path in sorted(Path(".").glob(pattern)):
                if "__pycache__" not in path.parts:
                    archive.write(path)
    return base64.b64encode(buffer.getvalue()).decode()


cells = []


def add(source, kind="code"):
    cell = dict(cell_type=kind, id=f"ringfir-{len(cells)}", metadata={},
                source=source.strip().splitlines(True))
    if kind == "code":
        compile(source, "notebook", "exec")
        cell.update(outputs=[], execution_count=None)
    cells.append(cell)


add("""# RingFIR · SD 1.5 LoRA
Import this notebook, attach the extracted ringfir_training dataset, enable Internet and select one GPU.
The first run tests two optimizer updates, saves an adapter and compares it with the base model.
Change MODE to "train" for a full run. Save a Kaggle version with outputs to keep checkpoints.
The code snapshot below is built from the project's src and configs folders. No GitHub publication is required.""", "markdown")
add('''MODE = "smoke"  # "smoke", "train" or "resume"
USE_DAGSHUB = False  # enable after attaching all three MLFLOW secrets
TUNE = False  # optional three additional trials before a fresh full run
RESUME = ""  # /kaggle/input/.../outputs/latest.pt
DATA = ""  # leave empty to discover the dataset
TOTAL_STEPS = 1200
LR = None  # use the original learning rate for resume if a tuned run was used''')
add('''import os, sys, subprocess, io, base64, zipfile, json
from pathlib import Path
os.environ["USE_TF"] = "0"
work = Path("/kaggle/working")
project = work / "ringfir_project"
project.mkdir(exist_ok=True)
snapshot = "SNAPSHOT"
with zipfile.ZipFile(io.BytesIO(base64.b64decode(snapshot))) as archive:
    archive.extractall(project)
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-r", str(project / "requirements.txt")], check=True)
gpu_check = """
import torch
if not torch.cuda.is_available():
    raise RuntimeError("PyTorch cannot access CUDA. Enable a Kaggle GPU.")
print(f"PyTorch training device: {torch.cuda.get_device_name(0)} (cuda:0)")
print(f"Available GPUs: {torch.cuda.device_count()}. This pipeline uses one.")
"""
subprocess.run([sys.executable, "-c", gpu_check], check=True)'''.replace("SNAPSHOT", bundle()))
add('''from kaggle_secrets import UserSecretsClient
secrets = UserSecretsClient()
if USE_DAGSHUB:
    for key in ("MLFLOW_TRACKING_URI", "MLFLOW_TRACKING_USERNAME", "MLFLOW_TRACKING_PASSWORD"):
        os.environ[key] = secrets.get_secret(key)
else:
    os.environ["MLFLOW_TRACKING_URI"] = "sqlite:////kaggle/working/mlflow.db"
try:
    token = secrets.get_secret("HF_TOKEN")
except Exception:
    token = None
if token:
    os.environ["HF_TOKEN"] = token

if DATA:
    root = Path(DATA)
else:
    roots = [p.parent for p in Path("/kaggle/input").rglob("metadata.jsonl")
             if (p.parent / "images" / "001_001.png").exists()]
    if len(roots) != 1:
        raise ValueError(f"Set DATA to the folder containing metadata.jsonl and images. Found {roots}")
    root = roots[0]
os.environ["RINGFIR_ROOT"] = str(root)

def run(script, *args):
    subprocess.run([sys.executable, "-u", str(project / script), *map(str, args)],
                   cwd=project, check=True)

run("train.py", "--check")''')
add('''assert MODE in {"smoke", "train", "resume"}
if MODE == "resume" and not Path(RESUME).is_file():
    raise ValueError("Set RESUME to your previous latest.pt")
out = work / ("smoke" if MODE == "smoke" else "outputs")
if MODE == "smoke" and (out / "latest.pt").exists():
    import tempfile
    out = Path(tempfile.mkdtemp(prefix="smoke-", dir=work))
print("Run directory", out)
if TUNE and MODE == "train":
    study = work / "tuning"
    run("tune.py", "--output", study)
    LR = json.loads((study / "best_params.json").read_text())["learning_rate"]
options = ["--output", out, "--steps", 2 if MODE == "smoke" else TOTAL_STEPS]
if MODE == "resume":
    options.extend(["--resume", RESUME])
if LR is not None:
    options.extend(["--lr", LR])
run("train.py", *options)''')
add("""## Compare designs
The top row uses the base model. The bottom row uses the best validation adapter with identical prompts and seeds. Two updates only test the code path. Judge design quality after training.""", "markdown")
add('''from IPython.display import Image, display
run("evaluate.py", "--adapter", out / "best", "--output", out / "evaluation")
display(Image(filename=str(out / "loss.png")))
display(Image(filename=str(out / "evaluation/comparison.png")))
print("Adapter", out / "best")
print("Resume checkpoint", out / "latest.pt")''')
notebook = dict(cells=cells, nbformat=4, nbformat_minor=5,
                metadata={"kernelspec": {"name":"python3", "display_name":"Python 3", "language":"python"}})
Path("kaggle/kaggle_train.ipynb").write_text(json.dumps(notebook, indent=1))
if "--data" in sys.argv:
    dataset(Path("data/ringfir_captioned"))
