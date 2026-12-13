# Jewellery design generation using Generative AI

This final-year project adapts Stable Diffusion 1.5 to generate earring designs from text. Training and evaluation run independently of the application.

| Directory | Purpose |
| --- | --- |
| [training](training/README.md) | Training, tuning, evaluation scripts, tests and Kaggle notebooks |
| `application/frontend/` | [JDG design studio](application/frontend/README.md) built with React, TypeScript, Vite and Tailwind CSS |
| `application/backend/` | [Bun and Express API](application/backend/README.md) with Better Auth and PostgreSQL via Prisma |
| [application/inference](application/inference/README.md) | FastAPI mock and live inference, with Modal deployment configuration |
| `data/` | Local datasets, adapters and evaluation archives, excluded from Git |
| [report](report/README.txt) | Overleaf project and historical code snapshot |

## Research workflow

Run the following from the repository root in a Python environment with the training dependencies installed.

```sh
cd training
python train.py --check
python -m unittest discover -s tests
```

The data check expects `data/ringfir_captioned/metadata.jsonl` and its images at the repository root. Set `RINGFIR_ROOT` or pass `--data` to override that location. Keep local tracking secrets in the ignored root `.env`. See [.env.example](.env.example).

## Selected model

Use the original 1,200-step adapter at strength 0.8 with SD 1.5, guidance 7 and 25 inference steps. Its local path is `data/original_1200/pytorch_lora_weights.safetensors`. The [final comparison](training/evaluation/finalists/README.md) documents the selection. The [studio notebook](training/kaggle/kaggle_final_studio.ipynb) runs on Kaggle with both finalist adapters attached.

Edit the live research code under `training/`. The copy under `report/code/` preserves the source referenced by the report.
