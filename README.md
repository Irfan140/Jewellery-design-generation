# JDG Studio · AI earring design

**JDG** is a final-year project that uses Stable Diffusion 1.5 and a LoRA adapter to turn text descriptions into earring concepts. Start from a gallery example or write a prompt, then compare designs, save favourites and download PNGs. The images are visual concepts that require a jeweller’s review before manufacture.

[Open JDG](https://jdg.irfan.bond) · [Release notes](CHANGELOG.md) · [Model v1.0.0](https://huggingface.co/Irfan140/JDG-SD15-LoRA/tree/v1.0.0)

[Run locally](#run-jdg-locally) · [Mobile setup](#run-the-mobile-app) · [Architecture](#production-architecture) · [Training and evaluation](#research-workflow) · [Contribute](CONTRIBUTING.md)

**Trying JDG for the first time?** Start with the local mock demo. It uses saved images so you can test sign-in, generation and history without a GPU. Live mode generates new designs and uses Modal credits.

![JDG home page with the design studio and featured earrings](report/figures/jdg-home.jpg)

## Project structure

| Directory | Purpose |
| --- | --- |
| [training](training/README.md) | Training, tuning, evaluation scripts, tests and Kaggle notebooks |
| `application/frontend/` | [JDG design studio](application/frontend/README.md) built with React, TypeScript, Vite and Tailwind CSS |
| `application/mobile/` | [JDG for Android and iOS](application/mobile/README.md) built with Expo SDK 55, React Native and StyleSheet |
| `application/shared/` | Shared gallery prompts, seeds, design types and studio options |
| `application/backend/` | [Bun and Express API](application/backend/README.md) with Better Auth and PostgreSQL via Prisma |
| [application/inference](application/inference/README.md) | FastAPI mock and live inference, with Modal deployment configuration |
| `data/` | Local datasets, adapters and evaluation archives, excluded from Git |
| [report](report/README.txt) | Overleaf project and historical code snapshot |

## Production architecture

```mermaid
flowchart LR
    Web["React studio on Vercel"] -->|HTTPS| Proxy["Caddy on Lightsail"]
    Mobile["Expo mobile app"] -->|HTTPS| Proxy
    Proxy --> API["Express API"]
    API -->|Sessions, designs and usage| DB["Neon PostgreSQL"]
    API -->|Private images and previews| Storage["Cloudflare R2"]
    API -->|Prompt and settings| Service["FastAPI on Modal"]
    Service --> GPU["SD 1.5 + LoRA"]
    GPU -->|Generated PNG| Service
    Service -->|Image and seed| API
```

Only Express calls the inference API on behalf of the clients. In a local mock run, Express uses local PostgreSQL for metadata and images, and FastAPI returns a saved PNG selected by seed.

Vercel serves the React studio at [jdg.irfan.bond](https://jdg.irfan.bond). The web and Expo clients use the Express API at `https://jdg-backend.irfan.bond`. Caddy terminates HTTPS on AWS Lightsail and forwards requests over a private Docker network to `jdg-backend:4100`.

1. Express checks the Better Auth session, validates the design settings and reserves a live generation attempt against account and studio limits.
2. Express sends the prompt and settings to FastAPI on Modal. The GPU worker loads Stable Diffusion 1.5 with the pinned Hugging Face LoRA adapter.
3. The backend stores private images and previews in Cloudflare R2. Neon PostgreSQL stores accounts, sessions, design metadata and usage. Express checks ownership before serving saved designs.

Vercel builds the web app from `main`. For backend changes on `main`, [GitHub Actions](.github/workflows/publish-backend.yml) publishes a commit-tagged Docker image. With automatic deployment enabled, the VPS applies Prisma migrations, replaces the API container and checks [readiness](https://jdg-backend.irfan.bond/ready). If startup or readiness fails, the script attempts to restore the previous image. Database migrations remain applied. See the [deployment guide](application/backend/README.md#automatic-deployment-to-lightsail) for setup and recovery. Expo builds and Modal deployments run separately.

## Run JDG locally

### First setup

On Linux or macOS, install Bun 1.4.5, Node.js 22.13+, Docker with Compose, uv and OpenSSL. For the local mock demo you can skip the training dataset, model weights, Google OAuth and Modal account.

Clone the repository if you need a working copy.

```sh
git clone https://github.com/Irfan140/jdg-studio.git
cd jdg-studio
```

From the repository root, install the dependencies and create the backend configuration.

```sh
(cd application/backend && bun install --frozen-lockfile && cp -n .env.example .env.development)
(cd application/frontend && bun install --frozen-lockfile)
(cd application/inference && uv venv --python 3.13 && uv pip install -r pyproject.toml)
```

In `application/backend/.env.development`, set `BETTER_AUTH_SECRET` to the output of `openssl rand -hex 32`. Before the first database startup, generate a separate password with the same command and replace `local_dev_only` in both `POSTGRES_PASSWORD` and `DATABASE_URL`. Keep existing credentials if the database is already initialized.

The mock launcher shares a temporary key between Express and FastAPI if no inference key is configured in `application/inference/.env.development`. For live generation, set `INFERENCE_URL` to the deployed HTTPS `.modal.run` origin without a trailing slash and set `INFERENCE_API_KEY` in `application/backend/.env.development`. Keep these credentials out of the frontend.

### Start the application

Start Docker and stop any separately running JDG terminals first. Choose one command from the repository root.

| Command | Inference |
| --- | --- |
| `bun run dev` | Local FastAPI on port 8000 using saved mock images. Safe for rehearsals even when the backend .env.development selects live. |
| `bun run dev:live` | Existing Modal service from the backend .env. Requires Internet and uses credits when generating designs. |

Wait for **JDG ready**, then visit [localhost:5173](http://localhost:5173). Express listens on port 4100. Both modes share the local database, including accounts and design history. Mock images depend on the seed and ignore prompt text. Use live mode for a new prompt-driven design.

### Verify the mock demo

1. Open the gallery while signed out. Choose a design to open in the studio.
2. Sign in with a local test account or create one with email and password. Confirm the studio kept the prompt and seed.
3. Generate a design, open History and download the PNG. Refresh the page and check that the design is still there.

If startup stalls, check [API health](http://localhost:4100/health) and [mock service health](http://127.0.0.1:8000/health). The launcher waits for the mock service before starting Express.

### Stop or change ports

Press Ctrl+C before switching modes. PostgreSQL stays running. To stop it separately, run `docker compose --env-file .env.development stop postgres` from `application/backend`. The launcher leaves saved .env.development files unchanged. It starts Compose, generates Prisma Client and applies pending migrations to the local ringfir database on port 5433.

For a port conflict, stop the conflicting server or run `JDG_PORT_OFFSET=231 bun run dev` for ports 5404 (web), 4331 (API) and 8231 (mock). Use email login with alternate ports unless you have also registered the alternate Google callback. Use a separate browser profile if running alongside another instance because localhost cookies span ports.

## Run the mobile app

After completing local setup, leave `bun run dev` running for mock inference.
The web and mobile clients share Express accounts, design history and favourites.
For an Android device with USB debugging enabled, install the Android SDK and
JDK, then run the following from the repository root in a second terminal.

```sh
cd application/mobile
bun install --frozen-lockfile
adb reverse tcp:4100 tcp:4100
bun run android
```

The first run builds a development client and starts Metro. See the
[mobile guide](application/mobile/README.md) for iOS, Google sign-in and
testing on a different network.

## Research workflow

Use a separate Python 3.11+ environment for [training and evaluation](training/README.md). For a fresh setup, start at the repository root. Skip the venv creation step if you already have a training environment. The dataset check requires local images.

```sh
cd training
uv venv --python 3.13
uv pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests
.venv/bin/python train.py --check
```

The data check expects `data/ringfir_captioned/metadata.jsonl` and its images at the repository root. Set `RINGFIR_ROOT` or pass `--data` to override that location. Keep local tracking secrets in the ignored `training/.env`. See [the training environment template](training/.env.example).

## Selected model

Use the original 1,200-step adapter at strength 0.8 with SD 1.5, guidance 7 and 25 inference steps. Its local path is `data/original_1200/pytorch_lora_weights.safetensors`. The [final comparison](training/evaluation/finalists/README.md) documents the selection. The [studio notebook](training/kaggle/kaggle_final_studio.ipynb) runs on Kaggle with both finalist adapters attached.

Edit the live research code under `training/`. The copy under `report/code/` preserves the source referenced by the report.

## Report and presentation

Upload the contents of [report/](report/README.txt) to Overleaf with pdfLaTeX selected. Fill in [details.tex](report/details.tex) once for both documents.

- [main.tex](report/main.tex) builds the report, including the [editable ER and UML diagrams](report/diagrams/).
- [presentation.tex](report/presentation.tex) builds the ten-slide presentation.
- [viva.md](report/viva.md) contains the demo plan and practice questions.

Generated PDFs, videos and ZIP archives in `outputs/` are local artifacts. See [AGENTS.md](AGENTS.md) for component checks and development conventions.

## Version tracking

JDG uses one GitHub release for the repository and separate [Hugging Face tags](https://huggingface.co/Irfan140/JDG-SD15-LoRA/tree/v1.0.0) for the adapter. See the [changelog](CHANGELOG.md) for changes since the latest release and [versions.json](versions.json) for the selected weights and dataset metadata checksum.

When switching adapters, update the Modal revision and expected checksum together, verify the weights and run the inference tests. Record the selection in the manifest and changelog. The manifest documents the configuration. Editing it alone does not change the deployed model.

## Production monitoring

[GitHub Actions](.github/workflows/monitor.yml) checks the home and Studio HTML and API liveness every 15 minutes on the default branch. The hourly and manual runs also check readiness (Neon, R2 and Modal metadata). These probes can wake services but do not generate images. Three failed attempts fail the workflow. Enable GitHub Actions failure notifications to receive alerts. A successful probe does not verify login or browser rendering.

The Lightsail timer in [scripts/monitoring](scripts/monitoring) samples the shared host every five minutes. It writes to the local journal and exits with an error below 100 MiB available RAM or 10% free swap, at 85% root disk usage, or above twice the CPU count in 15-minute load. It does not send external notifications or restart services.

```sh
systemctl list-timers jdg-resources.timer
sudo journalctl -u jdg-resources.service --since today --no-pager
```

To install on a replacement Ubuntu VPS, run from the monitoring directory.

```sh
sudo install -D -m 0644 resources.sh /usr/local/lib/jdg-monitor/resources.sh
sudo install -m 0644 jdg-resources.service jdg-resources.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now jdg-resources.timer
```
