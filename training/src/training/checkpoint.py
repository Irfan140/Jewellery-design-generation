import os
import torch


def save(path, model, optimizer, scaler, step, signature, history, best):
    params = {k: v.detach().cpu() for k, v in model.named_parameters() if v.requires_grad}
    state = dict(params=params, optimizer=optimizer.state_dict(), scaler=scaler.state_dict(),
                 step=step, signature=signature, history=history, best=best,
                 cpu_rng=torch.get_rng_state(),
                 cuda_rng=torch.cuda.get_rng_state() if torch.cuda.is_available() else None)
    tmp = path.with_suffix(".tmp")
    torch.save(state, tmp)
    os.replace(tmp, path)


def restore(path, model, optimizer, scaler, signature):
    state = torch.load(path, map_location="cpu", weights_only=True)
    if signature != state["signature"]:
        raise ValueError("Checkpoint model, training settings or data split differs")
    params = {k: v for k, v in model.named_parameters() if v.requires_grad}
    if params.keys() != state["params"].keys():
        raise ValueError("Adapter parameters differ")
    with torch.no_grad():
        for k, v in params.items():
            v.copy_(state["params"][k])
    optimizer.load_state_dict(state["optimizer"])
    scaler.load_state_dict(state["scaler"])
    torch.set_rng_state(state["cpu_rng"])
    if state["cuda_rng"] is not None:
        torch.cuda.set_rng_state(state["cuda_rng"])
    return state["step"], state["history"], state["best"]
