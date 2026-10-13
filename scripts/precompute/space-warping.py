"""Precompute the training runs of the "space warping" lab (lesson 1.4).

For each scenario (easy, medium, hard) a small tanh network is trained with full-batch Adam in plain NumPy
on a 2-D dataset (linearly separable blobs, XOR blobs, two spirals). Only the *weights* of selected epochs are
stored: the browser runs the forward pass itself to warp the grid layer by layer.

Run:  .venv/Scripts/python scripts/precompute/space-warping.py
Writes: public/data/space-warping/{easy,medium,hard}.json  (format PrecomputedFile, see src/components/lab-kit/precomputed.ts)
Only NumPy is used and every random choice comes from fixed seeds, so the output is reproducible.
"""

import json
from pathlib import Path

import numpy as np

LAB = "space-warping"
SEED = 20261012
VERSION = 1
DOMAIN = 1.4  # the grid drawn by the lab covers [-DOMAIN, DOMAIN]^2
OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "data" / LAB
DECIMALS = 6


# ---------------------------------------------------------------------------------------------------------------------
# Datasets
# ---------------------------------------------------------------------------------------------------------------------
def blobs_separable(rng):
    n = 100
    a = rng.normal([-0.5, -0.4], 0.22, size=(n, 2))
    b = rng.normal([0.5, 0.4], 0.22, size=(n, 2))
    return np.concatenate([a, b]), np.concatenate([np.zeros(n), np.ones(n)])


def blobs_xor(rng):
    n = 60
    centers = [(-0.6, -0.6, 0), (0.6, 0.6, 0), (-0.6, 0.6, 1), (0.6, -0.6, 1)]
    xs, ys = [], []
    for cx, cy, label in centers:
        xs.append(rng.normal([cx, cy], 0.2, size=(n, 2)))
        ys.append(np.full(n, label, dtype=float))
    return np.concatenate(xs), np.concatenate(ys)


def spirals(rng, per_arm=100, turns=1.0, noise=0.03):
    t = np.sqrt(np.linspace(0.02, 1.0, per_arm))
    theta = turns * 2 * np.pi * t
    xs, ys = [], []
    for k in range(2):
        a = theta + k * np.pi
        pts = np.stack([t * np.cos(a), t * np.sin(a)], axis=1) + rng.normal(0, noise, size=(per_arm, 2))
        xs.append(pts)
        ys.append(np.full(per_arm, k, dtype=float))
    return np.concatenate(xs), np.concatenate(ys)


# ---------------------------------------------------------------------------------------------------------------------
# A tiny tanh network with a logistic output, trained with full-batch Adam
# ---------------------------------------------------------------------------------------------------------------------
def init_params(sizes, rng):
    weights, biases = [], []
    for fan_in, fan_out in zip(sizes[:-1], sizes[1:]):
        limit = np.sqrt(6.0 / (fan_in + fan_out))
        weights.append(rng.uniform(-limit, limit, size=(fan_out, fan_in)))
        biases.append(np.zeros(fan_out))
    return weights, biases


def forward(X, weights, biases):
    """Returns the activations of every layer (inputs first) and the output logits."""
    activations = [X.T]
    for W, b in zip(weights[:-1], biases[:-1]):
        activations.append(np.tanh(W @ activations[-1] + b[:, None]))
    logits = (weights[-1] @ activations[-1] + biases[-1][:, None])[0]
    return activations, logits


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


def bce(logits, y):
    # log(1 + e^z) - y z, written stably
    return float(np.mean(np.maximum(logits, 0) - logits * y + np.log1p(np.exp(-np.abs(logits)))))


def accuracy(logits, y):
    return float(np.mean((logits > 0) == (y > 0.5)))


def gradients(X, y, weights, biases):
    acts, logits = forward(X, weights, biases)
    n = len(y)
    delta = ((sigmoid(logits) - y) / n)[None, :]
    gW = [None] * len(weights)
    gb = [None] * len(weights)
    for layer in range(len(weights) - 1, -1, -1):
        gW[layer] = delta @ acts[layer].T
        gb[layer] = delta.sum(axis=1)
        if layer > 0:
            delta = (weights[layer].T @ delta) * (1.0 - acts[layer] ** 2)
    return gW, gb


def train(X, y, sizes, init_seed, epochs, lr, frame_epochs, Xv, yv):
    rng = np.random.default_rng(init_seed)
    weights, biases = init_params(sizes, rng)
    params = weights + biases
    m = [np.zeros_like(p) for p in params]
    v = [np.zeros_like(p) for p in params]
    n_layers = len(weights)
    frames = []

    def snapshot(epoch):
        # Metrics are computed on the *rounded* weights that are written to disk, so the file is self-consistent.
        rw = [np.round(W, DECIMALS) for W in weights]
        rb = [np.round(b, DECIMALS) for b in biases]
        _, lt = forward(X, rw, rb)
        _, lv = forward(Xv, rw, rb)
        frames.append(
            {
                "epoch": int(epoch),
                "trainLoss": round(bce(lt, y), 6),
                "valLoss": round(bce(lv, yv), 6),
                "accuracy": round(accuracy(lt, y), 6),
                "valAccuracy": round(accuracy(lv, yv), 6),
                "layers": [{"W": W.tolist(), "b": b.tolist()} for W, b in zip(rw, rb)],
            }
        )

    wanted = set(frame_epochs)
    if 0 in wanted:
        snapshot(0)
    for epoch in range(1, epochs + 1):
        gW, gb = gradients(X, y, weights, biases)
        grads = gW + gb
        for i, (p, g) in enumerate(zip(params, grads)):
            m[i] = 0.9 * m[i] + 0.1 * g
            v[i] = 0.999 * v[i] + 0.001 * g * g
            m_hat = m[i] / (1 - 0.9**epoch)
            v_hat = v[i] / (1 - 0.999**epoch)
            p -= lr * m_hat / (np.sqrt(v_hat) + 1e-8)  # in place: weights and biases are views of `params`
        assert len(weights) == n_layers
        if epoch in wanted:
            snapshot(epoch)
    return frames


def frame_schedule(epochs, count=90):
    """Dense early (where the picture changes fastest), sparse late. Always contains 0 and `epochs`."""
    geometric = np.unique(np.round(np.geomspace(1, epochs, count - 20)).astype(int))
    linear = np.round(np.linspace(0, epochs, 20)).astype(int)
    return sorted(set(geometric.tolist()) | set(linear.tolist()) | {0, epochs})


def linear_baseline(X, y, Xv, yv):
    """(train accuracy, validation accuracy) of the best single line, found on the training set."""
    best_acc, best_dir = -1.0, None
    positives = y > 0.5
    for angle in np.linspace(0, np.pi, 360, endpoint=False):
        direction = np.array([np.cos(angle), np.sin(angle)])
        projection = X @ direction
        order = np.argsort(projection)
        ps = positives[order]
        neg_before = np.concatenate([[0], np.cumsum(~ps)])
        pos_after = ps.sum() - np.concatenate([[0], np.cumsum(ps)])
        correct = neg_before + pos_after  # first k predicted 0, rest predicted 1
        for sign, scores in ((1, correct), (-1, len(y) - correct)):
            k = int(np.argmax(scores))
            if scores[k] / len(y) > best_acc:
                sorted_proj = projection[order]
                lo = sorted_proj[k - 1] if k > 0 else sorted_proj[0] - 1
                hi = sorted_proj[k] if k < len(y) else sorted_proj[-1] + 1
                best_acc, best_dir = float(scores[k] / len(y)), (sign * direction, sign * (lo + hi) / 2)
    w, threshold = best_dir
    return round(best_acc, 4), round(accuracy(Xv @ w - threshold, yv), 4)


SCENARIOS = {
    "easy": dict(make=blobs_separable, sizes=[2, 2, 1], epochs=400, lr=0.05, target=0.97, seeds=range(1, 40)),
    "medium": dict(make=blobs_xor, sizes=[2, 2, 1], epochs=1500, lr=0.05, target=0.95, seeds=range(1, 80)),
    "hard": dict(make=spirals, sizes=[2, 2, 2, 2, 1], epochs=6000, lr=0.02, target=0.96, seeds=range(1, 80)),
}


def run_scenario(name, cfg, offset):
    rng = np.random.default_rng(SEED + offset)
    X, y = cfg["make"](rng)
    X = np.round(X, 4)  # train on exactly the coordinates that are written to the file
    order = rng.permutation(len(y))
    n_val = len(y) // 5
    val_idx, train_idx = order[:n_val], order[n_val:]
    Xt, yt, Xv, yv = X[train_idx], y[train_idx], X[val_idx], y[val_idx]

    schedule = frame_schedule(cfg["epochs"])
    best = None
    for init_seed in cfg["seeds"]:
        frames = train(Xt, yt, cfg["sizes"], init_seed, cfg["epochs"], cfg["lr"], schedule, Xv, yv)
        last = frames[-1]
        score = min(last["accuracy"], last["valAccuracy"])
        starts_near_chance = 0.3 <= frames[0]["accuracy"] <= 0.7
        # prefer runs that start near chance (a fair "before") and end above the target
        rank = (starts_near_chance and score >= cfg["target"], score)
        if best is None or rank > best[0]:
            best = (rank, init_seed, frames)
        if rank[0]:
            break
    _, init_seed, frames = best
    baseline_train, baseline_val = linear_baseline(Xt, yt, Xv, yv)

    is_val = np.zeros(len(y), dtype=bool)
    is_val[val_idx] = True
    points = [
        {"x": round(float(X[i, 0]), 4), "y": round(float(X[i, 1]), 4), "label": int(y[i]), "split": "val" if is_val[i] else "train"}
        for i in range(len(y))
    ]
    payload = {
        "lab": LAB,
        "scenario": name,
        "seed": SEED,
        "version": VERSION,
        "meta": {
            "sizes": cfg["sizes"],
            "activation": "tanh",
            "optimizer": "adam",
            "learningRate": cfg["lr"],
            "epochs": cfg["epochs"],
            "initSeed": init_seed,
            "domain": DOMAIN,
            "linearBaseline": {"accuracy": baseline_train, "valAccuracy": baseline_val},
            "points": points,
        },
        "frames": frames,
    }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / f"{name}.json"
    path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    first, last = frames[0], frames[-1]
    print(
        f"{name:6s} sizes={cfg['sizes']} initSeed={init_seed} frames={len(frames)} "
        f"acc {first['accuracy']:.3f} -> {last['accuracy']:.3f} (val {last['valAccuracy']:.3f}) "
        f"loss {first['trainLoss']:.3f} -> {last['trainLoss']:.4f} linear baseline {baseline_train:.3f} "
        f"size {path.stat().st_size / 1024:.1f} KB"
    )


def main():
    for offset, (name, cfg) in enumerate(SCENARIOS.items()):
        run_scenario(name, cfg, offset)


if __name__ == "__main__":
    main()
