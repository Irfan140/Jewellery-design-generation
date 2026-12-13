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

## Run JDG locally

Start Docker and stop any separately running JDG terminals first. On Linux or macOS, run one of these commands from the repository root after setup.

| Command | Inference |
| --- | --- |
| `bun run dev` | Local FastAPI on port 8000 using saved mock images. Safe for rehearsals even when the backend .env selects live. |
| `bun run dev:live` | Existing Modal service from the backend .env. Requires Internet and uses credits when generating designs. |

Wait for **JDG ready**, then visit [localhost:5173](http://localhost:5173). Express listens on port 4100. Both modes share the local database, including accounts and design history. Mock images depend on the seed and ignore prompt text. Use live mode for a new prompt-driven design.

Press Ctrl+C before switching modes. PostgreSQL stays running. To stop it separately, run `docker compose stop postgres` from `application/backend`. The launcher leaves saved .env files unchanged. It starts Compose, generates Prisma Client and applies pending migrations to the local ringfir database on port 5433.

For a port conflict, stop the conflicting server or run `JDG_PORT_OFFSET=231 bun run dev` for ports 5404 (web), 4331 (API) and 8231 (mock). Use email login with alternate ports unless you have also registered the alternate Google callback. Use a separate browser profile if running alongside another instance because localhost cookies span ports.

### First setup on a new computer

Install Bun, Node.js 22.13+ and Docker Compose. Run `bun install --frozen-lockfile` separately in the backend and frontend folders. Follow the [backend environment setup](application/backend/README.md) and the [mock Python setup](application/inference/README.md). For live mode set INFERENCE_URL to the HTTPS Modal web origin and INFERENCE_API_KEY to its current key in application/backend/.env. The root .env is for training. Keep all credentials local.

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
