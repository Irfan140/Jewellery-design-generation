"""Run from training/. Use --clip for the semantic evaluation."""
import argparse
import csv
import hashlib
import io
import itertools
import json
import zipfile
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image


def write(path, records):
    with path.open('w', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=records[0], lineterminator='\n')
        writer.writeheader()
        writer.writerows(records)


def load_inputs(root):
    inputs, images, hashes = [], [], {}
    for checkpoint in (1200, 2400):
        with zipfile.ZipFile(root / f'ringfir_{checkpoint}_full.zip') as z:
            settings = json.loads(z.read('settings.json'))
            settings.pop('adapter')
            if checkpoint == 1200:
                config = settings
            elif settings != config:
                raise ValueError('Evaluation settings differ')
            if len(settings['prompts']) != 10 or len(settings['seeds']) != 3:
                raise ValueError('Expected ten prompts and three seeds')
            for i, prompt in enumerate(settings['prompts'], 1):
                for seed, strength in itertools.product(settings['seeds'], settings['strengths']):
                    file = f'p{i:02}_seed{seed}_scale{strength}.png'
                    image = Image.open(io.BytesIO(z.read(file))).convert('RGB')
                    if image.size != (512, 512):
                        raise ValueError(file)
                    if strength == 0:
                        digest = hashlib.sha256(image.tobytes()).hexdigest()
                        if checkpoint == 2400:
                            if hashes[file] != digest:
                                raise ValueError(f'Base mismatch at {file}')
                            continue
                        hashes[file] = digest
                    inputs.append(dict(checkpoint=checkpoint if strength else 0,
                                       strength=strength, prompt_id=i, seed=seed,
                                       file=file, prompt=prompt))
                    images.append(image)
    if len(images) != 270 or len(hashes) != 30:
        raise ValueError('Unexpected evaluation layout')
    return inputs, images, config


def patches(image):
    gray = np.asarray(image.convert('L'), dtype=np.float32) / 255
    return gray.reshape(64, 8, 64, 8).transpose(0, 2, 1, 3).reshape(-1, 64)


def block_ssim(a, b):
    """Equal-weight 8x8 disjoint grayscale windows, population moments."""
    x, y = a.mean(1), b.mean(1)
    u, v = a - x[:, None], b - y[:, None]
    lum = (2*x*y + 0.01**2) / (x*x + y*y + 0.01**2)
    structure = (2*(u*v).mean(1) + 0.03**2) / ((u*u + v*v).mean(1) + 0.03**2)
    return float((lum * structure).mean())


def image_metrics(rows, images):
    base, groups = {}, defaultdict(list)
    for row, image in zip(rows, images):
        key = row['prompt_id'], row['seed']
        p = patches(image)
        if row['checkpoint'] == 0:
            base[key] = p
        row['ssim_to_base'] = block_ssim(base[key], p)
        groups[row['checkpoint'], row['strength'], row['prompt_id']].append((row, p))
    for group in groups.values():
        for row, p in group:
            row['seed_distance'] = float(np.mean([1 - block_ssim(p, q)
                                                  for _, q in group if p is not q]))


def clip_scores(images, prompts, model_id):
    import os
    os.environ['USE_TF'] = '0'
    import torch
    from transformers import CLIPModel, CLIPProcessor

    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print('CLIP device', device)
    processor = CLIPProcessor.from_pretrained(model_id)
    model = CLIPModel.from_pretrained(model_id).eval().to(device)
    result = []
    with torch.inference_mode():
        for start in range(0, len(images), 16):
            batch = processor(text=prompts, images=images[start:start+16],
                              return_tensors='pt', padding=True).to(device)
            output = model(**batch)
            result.append((output.image_embeds @ output.text_embeds.T).cpu().numpy())
    return np.concatenate(result), getattr(model.config, '_commit_hash', None)


def semantic_metrics(rows, matrix):
    for row, scores in zip(rows, matrix, strict=True):
        i = row['prompt_id'] - 1
        row['clip_cosine'] = float(scores[i])
        row['clip_margin'] = float(scores[i] - np.delete(scores, i).max())
        row['prompt_top1'] = int(scores.argmax() == i)


def summarize(rows, keys, metrics):
    grouped = defaultdict(list)
    for r in rows:
        grouped[tuple(r[k] for k in keys)].append(r)
    return [dict(**dict(zip(keys, key)), n=len(g),
                 **{m: round(float(np.mean([r[m] for r in g])), 6) for m in metrics})
            for key, g in sorted(grouped.items())]


def main(root, out, clip=False):
    rows, images, config = load_inputs(root)
    out.mkdir(parents=True, exist_ok=True)
    image_metrics(rows, images)
    metrics = ['ssim_to_base', 'seed_distance']
    if clip:
        name = 'openai/clip-vit-base-patch32'
        matrix, revision = clip_scores(images, config['prompts'], name)
        semantic_metrics(rows, matrix)
        metrics += ['clip_cosine', 'clip_margin', 'prompt_top1']
        config.update(clip_model=name, revision=revision)
    keys = ['checkpoint', 'strength']
    summary = summarize(rows, keys, metrics)
    write(out/'images.csv', rows)
    write(out/'by_prompt.csv', summarize(rows, keys+['prompt_id'], metrics))
    write(out/'summary.csv', summary)
    (out/'settings.json').write_text(json.dumps(config, indent=2))
    print((out/'summary.csv').read_text())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--data', default=Path(__file__).resolve().parents[2] / 'data', type=Path)
    parser.add_argument('--out', default=Path(__file__).resolve().parent / 'quantitative', type=Path)
    parser.add_argument('--clip', action='store_true')
    args = parser.parse_args()
    main(args.data, args.out, args.clip)
