import torch
from torch.utils.data import DataLoader

from src.data.dataset import Pairs
from src.training.loss import diffusion_loss


@torch.no_grad()
def validate(pipe, scheduler, rows, cfg):
    pipe.unet.eval()
    gen = torch.Generator(device=pipe.unet.device).manual_seed(cfg["seed"])
    subset = Pairs(rows[:cfg["validation_images"]], cfg["data"])
    loader = DataLoader(subset, batch_size=1, generator=torch.Generator())
    try:
        values = [diffusion_loss(pipe, scheduler, b, gen).item() for b in loader]
        return sum(values) / len(values)
    finally:
        pipe.unet.train()
