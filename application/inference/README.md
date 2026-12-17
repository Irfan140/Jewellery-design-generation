# JDG inference

FastAPI serves a single earring adapter. Local development uses saved images by default. Live inference uses Stable Diffusion 1.5 and the Original 1200 U-Net adapter on CUDA. The application backend should call this service directly. Keep its key out of React, browser storage and Vite variables.

## Local mock

Run these commands from application/inference with uv installed. The first setup creates a private key if .env.development is missing. Keep that file local.

```sh
uv venv --python 3.13
uv pip install -r pyproject.toml
test -f .env.development || (umask 077 && sed "s/^INFERENCE_API_KEY=$/INFERENCE_API_KEY=$(openssl rand -hex 32)/" .env.example > .env.development)
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000
```

In another terminal in the same folder run `.venv/bin/python smoke.py`. Inspect outputs/mock-519.png. Visit http://127.0.0.1:8000/docs and enter the value of INFERENCE_API_KEY through Authorize. Restart the server after changing .env. Process variables take precedence. No GPU or model downloads are needed in mock mode.

The four mock PNGs are saved Original 1200 results from the final paired experiment. Filenames identify the original case. Seeds select fixtures cyclically. Mock mode ignores text and sampling controls, and the response explicitly reports mock mode.

## HTTP contract

| Route | Authentication | Result |
| --- | --- | --- |
| GET /health | Public | Process liveness only |
| GET /v1/model | X-API-Key | Mode, expected adapter digest, defaults and limits |
| POST /v1/generate | X-API-Key | Synchronous batch of PNG data URLs |
| GET /docs | Public | Swagger UI |

```json
{
  "prompt": "A pair of gold-tone hoops with a green heart on each hoop.",
  "negative_prompt": "blur",
  "seed": 519,
  "strength": 0.8,
  "guidance_scale": 7.0,
  "steps": 25,
  "num_images": 1,
  "width": 512,
  "height": 512
}
```

Only prompt is required. Each prompt is limited to 500 characters. Keep the most important features first because the SD text encoder can truncate long inputs. Seeds use unsigned 32-bit integers, default to a random value and increment per image with wraparound. Strength ranges from 0 to 1.2, guidance from 1 to 15 and steps from 5 to 50. The image size is fixed. INFERENCE_MAX_IMAGES limits each request to between one and four images.

The response includes success, mode, generation_time in seconds, starting seed and images. Each image has seed and url. The URL begins with `data:image/png;base64,`. It is self-contained. Decode the bytes in Express and store them before saving a permanent link. The service retains no gallery. Avoid logging request bodies, image data and keys.

Errors include 401 for credentials, 422 for validation or filtered batches, 503 for a busy local GPU, 504 for a timeout and 500 for an unexpected failure. A filtered image rejects the entire batch. Apply per-user rate limits and a request body limit at the backend. Avoid automatically retrying expensive generations.

## Modal deployment

Use a trusted Modal account. Deployment uploads Python source. On first use the GPU worker downloads the public [JDG adapter v1.0.0](https://huggingface.co/Irfan140/JDG-SD15-LoRA/tree/v1.0.0) into the Hugging Face cache on the Modal volume. It uses the exact tagged commit and verifies the SHA-256 before loading. A fresh cache requires public read access. Your local CLI login is never forwarded. GPU calls, storage, idle time and cold starts can consume credits. Check billing limits before deployment. Use a separate production key and keep it in a Modal secret named ringfir-api under INFERENCE_API_KEY. Use the same key in your server-side caller. Set INFERENCE_MAX_IMAGES to 1 in the secret for a low-cost demo.

1. Check the adapter revision in `modal_app.py` and the expected digest in `app/core/config.py` when changing model versions. Only local live inference needs a local adapter file.
2. Install the client and authenticate.

```sh
uv pip install -r pyproject.toml --extra deploy
.venv/bin/modal setup
```

3. Create the secret in the Modal dashboard. Start a temporary deployment.

```sh
.venv/bin/modal serve modal_app.py
```

4. Set `INFERENCE_URL` in `application/inference/.env.development` to your own HTTPS Modal web origin. Shell variables take precedence. Both smoke.py and benchmark.py accept only that exact remote origin or local HTTP/HTTPS on localhost or 127.0.0.1. They reject paths and redirects and bypass proxies. In a second terminal run the following against your own endpoint. The smoke script reads the local .env.development key unless overridden. The live test generates one image and uses GPU time.

```sh
export INFERENCE_URL=https://your-endpoint.modal.run
read -rs INFERENCE_API_KEY
export INFERENCE_API_KEY
.venv/bin/python smoke.py "$INFERENCE_URL" --expect live
unset INFERENCE_API_KEY
```

5. Inspect outputs/live-519.png and the Modal logs. Stop the temporary deployment and run `.venv/bin/modal deploy modal_app.py` for a persistent endpoint.

The CPU gateway handles authentication, validation, health and model metadata. Only generation submits a GPU call. The worker uses one T4 container at most, zero minimum and a 30-second scale-down window. This limits concurrency but does not cap total cost. The base model downloads on first use and the Hugging Face cache uses a Modal Volume. A cold start or queue can exceed the gateway timeout (default 120 seconds, maximum 140). On timeout the gateway requests cancellation. Check logs before retrying.

## Optional local CUDA and Docker

For local live mode install `uv pip install -r pyproject.toml --extra live` with a CUDA-compatible PyTorch build. Set INFERENCE_MODE=live and launch the same Uvicorn command with one worker. Model loading is lazy. Local timeouts are checked between denoising steps and cannot interrupt a blocking download or GPU kernel. Only one request may change the adapter scale at a time. The generation loop handles each image sequentially.

```sh
docker build -t ringfir-api .
docker run --rm --env-file .env.development -p 127.0.0.1:8000:8000 ringfir-api
```

For a CUDA-enabled Docker host build with --build-arg MODE=live and run with --gpus all, -e INFERENCE_MODE=live and a read-only bind mount from the adapter file to /models/pytorch_lora_weights.safetensors. Ensure LORA_PATH points to that container path. No weights or environment files are baked into the Docker image.

## Deployment checks and timing

GET / returns links to /health and /docs without allocating a GPU. The GPU worker loads the verified Original 1200 adapter into the U-Net only. It retains the safety checker. CUDA unavailability and GPU memory exhaustion return HTTP 503. Check the worker logs before retrying. Never retry a failed batch automatically.

Set GPU_IDLE_SECONDS in the deploying shell or local .env.development before running Modal. The default is 30 and the supported range here is 2 to 3600. Redeploy after changing it. A longer window can reduce cold starts but increases potential idle charges. This setting is read on the deploying machine, independent of the runtime secret.

Run the benchmark from this directory. The second command sends three billable live requests, one image per request. Update INFERENCE_URL when switching from the temporary endpoint to the permanent one. Use the permanent HTTPS URL printed by Modal and the matching API key.

```sh
.venv/bin/python benchmark.py
.venv/bin/python benchmark.py "$INFERENCE_URL" --expect live --runs 3
```

Results in outputs/benchmark-live.json separate client elapsed time from generation_time reported by the API. The latter includes GPU queueing, startup, transfer to the gateway and PNG encoding. The subsequent mean excludes the first request. Confirm worker reuse from the gpu_generation log before calling requests warm. Its cold field indicates that the pipeline needed loading. The load_seconds and render_seconds fields exclude scheduling and network transit. Rendering includes safety checks and PNG encoding.

### Temporary deployment baseline

Four successful T4 smoke requests at seed 519, 512 x 512, 25 steps, guidance 7 and strength 0.8 gave the following server times before the loader changes.

| Request | Seconds | Observation |
| --- | ---: | --- |
| 1 | 69.9142 | Initial download and load |
| 2 | 35.1665 | Pipeline loaded again |
| 3 | 6.9711 | No reload logged |
| 4 | 7.0409 | No reload logged |

The last two averaged 7.006 seconds. The dashboard showed $0.05 total usage including $0.04 for T4 in the observed window. This includes idle and startup costs. The small sample cannot predict a monthly bill. Verify the updated loader with smoke.py after deployment.

Python defaults to `.env.development`. Set `INFERENCE_ENV=production` to select the local, ignored `.env.production` file for Uvicorn or the smoke and benchmark tools. Modal uses its configured runtime secret.
