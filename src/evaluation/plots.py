def plot(history, out):
    import matplotlib.pyplot as plt

    fig, axes = plt.subplots(2, 1, figsize=(8, 6), sharex=True)
    for ax, key in zip(axes, ["train_loss", "val_loss"]):
        points = [(r["step"], r[key]) for r in history if key in r]
        if points:
            ax.plot(*zip(*points), marker=".")
        ax.set_ylabel(key)
    axes[-1].set_xlabel("Optimizer step")
    fig.tight_layout()
    fig.savefig(out / "loss.png")
    plt.close(fig)
