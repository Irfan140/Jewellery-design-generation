import torch
from torch.utils.data import DataLoader

from src.data.dataset import Pairs


def batches(rows, cfg, consumed):
    """Resume at a microbatch boundary without replaying image decoding."""
    batch = cfg["batch_size"]
    per_epoch = len(rows) // batch
    if not per_epoch:
        raise ValueError("Batch size exceeds training set")
    epoch, offset = divmod(consumed, per_epoch)
    while True:
        gen = torch.Generator().manual_seed(cfg["seed"] + epoch)
        order = torch.randperm(len(rows), generator=gen).tolist()[offset * batch:]
        yield from DataLoader(Pairs(rows, cfg["data"]), batch_size=batch, sampler=order,
                              drop_last=True, num_workers=cfg["data"]["workers"],
                              generator=gen, pin_memory=torch.cuda.is_available())
        offset = 0
        epoch += 1
