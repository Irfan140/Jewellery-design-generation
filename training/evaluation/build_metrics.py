"""Refresh the inference-free evaluation notebook and a single Kaggle upload."""
import json
from pathlib import Path
import zipfile

training = Path(__file__).resolve().parents[1]
cells = []
def add(source, markdown=False):
    cell = dict(id=f'metrics-{len(cells)}', metadata={},
                cell_type='markdown' if markdown else 'code',
                source=source.strip().splitlines(True))
    if not markdown:
        compile(source, 'cell', 'exec')
        cell.update(outputs=[], execution_count=None)
    cells.append(cell)


add("""# RingFIR · Quantitative evaluation
Attach the extracted ringfir_metrics_input dataset and enable Internet. A GPU is optional. The notebook scores existing PNGs. No adapter weights, training images or MLflow secrets are required. Download the final ZIP.""", True)
add('''import sys, subprocess
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "transformers==4.57.3", "huggingface-hub>=0.34,<1"], check=True)
import torch
if tuple(map(int, torch.__version__.split(".")[:2])) < (2,6):
    raise RuntimeError("Choose a Kaggle image with PyTorch >= 2.6 for CLIP weight loading")
print(torch.__version__)''')
add((training / 'evaluation/quantitative.py').read_text().split("if __name__")[0])
add('''import shutil
work = Path("/kaggle/working")
inputs = work / "eval_archives"
inputs.mkdir(exist_ok=True)
for step in (1200,2400):
    name = f"ringfir_{step}_full"
    matches = [p.parent for p in Path("/kaggle/input").rglob("settings.json") if p.parent.name==name]
    if len(matches)!=1:
        raise ValueError(f"Attach extracted ringfir_metrics_input.zip. Found {matches} for {name}")
    shutil.make_archive(str(inputs/name), "zip", root_dir=matches[0])
out = work / "ringfir_metrics"
main(inputs, out, clip=True)''')
add('''import pandas as pd
from IPython.display import display, FileLink
summary = pd.read_csv(out/"summary.csv")
display(summary.sort_values("clip_cosine", ascending=False))
archive = shutil.make_archive(str(out), "zip", root_dir=out)
display(FileLink(str(Path(archive).relative_to(work))))''')
add("""**Read the scores** — CLIP cosine measures alignment to the assigned text. Margin subtracts the best competing prompt's cosine. Top-1 is the fraction for which the assigned prompt ranked first among these ten. All three use higher values for stronger alignment. SSIM to base measures structural resemblance to the matched base output. Seed distance measures variation across seeds. Neither is a quality score. Interpret alongside visual review.""", True)
(training / 'kaggle/kaggle_metrics.ipynb').write_text(json.dumps(dict(cells=cells, nbformat=4, nbformat_minor=5,
    metadata=dict(kernelspec=dict(name='python3',display_name='Python 3',language='python'))),indent=1))
with zipfile.ZipFile(training / 'kaggle/ringfir_metrics_input.zip','w') as dest:
    for n in (1200,2400):
        name=f'ringfir_{n}_full'
        with zipfile.ZipFile(training.parent / f'data/{name}.zip') as archive:
            for file in archive.namelist():
                if file=='settings.json' or file.startswith('p') and file.endswith('.png'):
                    dest.writestr(f'{name}/{file}', archive.read(file))
