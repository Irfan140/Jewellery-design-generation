# RingFIR jewellery generation

Train a Stable Diffusion 1.5 attention LoRA on the cleaned RingFIR earring images. This follows the layout of [Irfan140/GAN](https://github.com/Irfan140/GAN). The U-Net attention adapters are trainable. The VAE, text encoder and original U-Net parameters stay frozen.

## Kaggle quick start

1. Create a private Kaggle dataset from `kaggle/ringfir_training.zip`. The extracted folder should contain `metadata.jsonl` and `images/`. Keep the original PNG filenames. Review dataset and model usage rights before publishing any outputs.
2. Import `kaggle/kaggle_train.ipynb` into Kaggle and attach the dataset. Select a single GPU such as a T4 and enable Internet for packages and weights. The notebook includes the project source. No GitHub repo or additional code upload is needed.
3. Run all with `MODE = "smoke"`. This tests two optimizer updates, validation, saving and reloading the adapter, and generates a comparison. The first model download can take time. If a model token is needed, attach a Kaggle secret called `HF_TOKEN`.
4. Set `MODE = "train"` for a fresh run and save a Kaggle version with outputs. Use a fresh session if the target already contains a checkpoint. The smoke run writes to a separate directory. Default training uses 1,200 optimizer steps, about 1.96 passes through 2,450 training images.
5. Inspect `outputs/evaluation/comparison.png`. Each column uses the same seed and prompt for the base model above and the adapted model below. Check motif fidelity, paired symmetry, colour, variety and resemblance to training examples.

### DagsHub and MLflow

Local MLflow SQLite tracking is the notebook default. To use DagsHub, create or choose a project there and enable the following three Kaggle Secrets for this notebook. Set `USE_DAGSHUB = True` before running the setup cells.

| Secret | Value |
| --- | --- |
| MLFLOW_TRACKING_URI | https://dagshub.com/YOUR_USERNAME/YOUR_REPOSITORY.mlflow |
| MLFLOW_TRACKING_USERNAME | DagsHub username |
| MLFLOW_TRACKING_PASSWORD | DagsHub token with write access to that repository |

The code uses the MLflow client directly as in the GAN project. It logs run parameters, sampled losses, config, history, loss curve and best adapter. Each resume starts another tracking run. Remote setup failures stop training. Subsequent logging failures warn and leave local files available. Keep credentials in Secrets or an ignored .env file. Avoid reusing a URI pointing at the GAN experiment.

### Outputs and recovery

| Path under /kaggle/working/outputs | Purpose |
| --- | --- |
| best/pytorch_lora_weights.safetensors | Adapter with the lowest measured validation loss |
| final/pytorch_lora_weights.safetensors | Last adapter |
| latest.pt | Latest optimizer, adapter, step, scaler, random states and loss history |
| config.yaml and validation.json | Effective settings and held-out filenames with captions |
| history.json and loss.png | Per-update training loss and periodic validation loss |
| evaluation/ | Base and adapted sample grid and prompts |

Keep the whole output folder, including `best/`. Files written to the live session can disappear if the session ends before outputs are saved. For shorter sessions, lower TOTAL_STEPS, save a version, then attach the saved notebook output as input. Set MODE to "resume", RESUME to the attached latest.pt path and TOTAL_STEPS to a **larger cumulative target**. Keep the same data, model, seed, learning rate and accumulation settings. A moved dataset is fine. If tuned, set LR from the saved config. Each checkpoint replaces the previous latest.pt every 100 updates and at completion. Only load checkpoints you trust.

### Settings and layout

- `configs/data.yaml` controls resolution, validation fraction and workers. The seeded 5% split holds out 129 images. It is image-level, so similar designs may appear in both sets.
- `configs/model.yaml` sets the [base model](https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5), LoRA rank and attention targets. Rank and alpha are both 8 by default.
- `configs/train.yaml` controls AdamW, learning rate 0.0001, batch size 1, accumulation 4, checkpoint intervals, prompts, tracking and tuning. Training uses FP16 mixed precision and gradient checkpointing. The VAE and trainable weights use FP32.
- `src/data`, `src/models`, `src/training`, `src/tracking`, `src/tuning`, `src/evaluation` and `src/utils` contain the reusable implementation.
- Validation estimates denoising MSE on the same 24 held-out examples with fixed noise every 200 steps and at the end. Set validation_images to 129 to use the complete split. This loss is a proxy for visual quality.
- Optional `TUNE = True` runs three sequential Optuna learning-rate trials of 100 steps each before fresh training. It adds GPU time. Trial results persist in tuning/study.db and tuning/best_params.json. Use a new study directory when changing the data or search space.

## Development

Run from the project root. Rebuild the notebook after changing code or configurations. Add --data when the cleaned dataset changes. The ZIP is ignored by Git.

```bash
python kaggle/build.py --data
python -m pip install -r requirements.txt
python train.py --check
python -m unittest discover -s tests
```

The following commands require CUDA. Set RINGFIR_ROOT or pass --data to change the dataset folder. Set MLFLOW_TRACKING_URI and credentials via .env for remote logging, or use --no-mlflow to disable logging.

```bash
python tune.py --output outputs/tuning --trials 3 --steps 100
python train.py --output outputs --steps 1200
python train.py --output outputs --resume outputs/latest.pt --steps 1600
python evaluate.py --adapter outputs/best --prompt "Gold-tone earrings with open butterfly wings and clear stones"
```

See the [Diffusers LoRA guide](https://huggingface.co/docs/diffusers/training/lora) and [DagsHub MLflow integration guide](https://dagshub.com/docs/integration_guide/mlflow_tracking/).
