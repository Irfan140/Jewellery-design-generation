import torch
import torch.nn.functional as F


def diffusion_loss(pipe, scheduler, batch, generator=None):
    images, texts = batch
    device = pipe.unet.device
    with torch.no_grad():
        ids = pipe.tokenizer(list(texts), padding="max_length", truncation=True,
                             max_length=pipe.tokenizer.model_max_length,
                             return_tensors="pt").input_ids
        context = pipe.text_encoder(ids.to(device))[0]
        posterior = pipe.vae.encode(images.to(device)).latent_dist
        latents = posterior.sample(generator=generator) * pipe.vae.config.scaling_factor
        noise = torch.randn(latents.shape, generator=generator, device=device)
        t = torch.randint(scheduler.config.num_train_timesteps, (len(images),),
                          device=device, generator=generator)
        noisy = scheduler.add_noise(latents, noise, t)
        mode = scheduler.config.prediction_type
        if mode not in ("epsilon", "v_prediction"):
            raise ValueError(mode)
        target = noise if mode == "epsilon" else scheduler.get_velocity(latents, noise, t)
    with torch.autocast("cuda", dtype=torch.float16, enabled=device.type == "cuda"):
        pred = pipe.unet(noisy.to(context.dtype), t, context).sample
    return F.mse_loss(pred.float(), target.float())
