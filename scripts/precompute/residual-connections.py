"""Precomputes the loss-landscape slices of the `residual-connections` lab (lesson 3.5).

For each scenario it trains, on the same toy data (two noisy moons, binary logistic loss) and from the same
initial weights, a deep MLP in three versions:

    plain      z_l = W_l phi(z_{l-1})                  (l = 2..L-1)
    residual   z_l = z_{l-1} + beta W_l phi(z_{l-1})   (l = 2..L-1), for beta in BETAS

with a linear stem z_1 = W_1 x + b_1 and a linear head out = W_L phi(z_{L-1}) + b_L (never residual). Then it
evaluates the loss on a 2D slice through the trained weights, in the style of Li et al. 2018 ("Visualizing the
loss landscape of neural nets"): two random directions d1, d2 whose rows are rescaled to the norm of the
corresponding rows of the trained weights ("filter normalisation"), loss(a, b) = L(theta* + a d1 + b d2) for
a, b in [-HALF, HALF]. Biases are not perturbed. The slice and the directions use fixed seeds.

Only NumPy is used and every random draw comes from a fixed seed, so the output is reproducible:

    .venv/Scripts/python -I scripts/precompute/residual-connections.py

Writes `public/data/residual-connections/{easy,medium,hard}.json` in the PrecomputedFile format
(`src/components/lab-kit/precomputed.ts`). Per frame (one every RECORD_EVERY training steps):
  epoch        training step
  trainLoss    training loss of the plain network
  residual     training losses of the residual networks, in the order of meta.betas
`meta.surfaces.plain` and `meta.surfaces.residual[i]` hold the slice (row-major, row j = b index, column i = a index,
GRID x GRID values) and some summary numbers of the trained network.
"""
import json
from pathlib import Path

import numpy as np

LAB_ID = "residual-connections"
VERSION = 1
WIDTH = 16
N_DATA = 200
STEPS = 1500
LR = 0.005
RECORD_EVERY = 30
GRID = 41
HALF = 0.5
BETAS = [0.3, 1.0]
LOSS_CAP = 50.0  # values above are clipped so that the file never holds inf/NaN
DECIMALS_SIG = 5  # significant digits kept for the slices

# name -> (activation, depth L, data seed, init seed, direction seed)
SCENARIOS = {
    "easy": ("tanh", 3, 101, 11, 5),
    "medium": ("sigmoid", 20, 102, 12, 5),
    "hard": ("tanh", 14, 103, 13, 5),
}

OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "data" / LAB_ID


def make_moons(n, rng, noise=0.12):
    """Two interleaved half circles, standardised; labels are +1 / -1."""
    t = rng.uniform(0.0, np.pi, n // 2)
    upper = np.stack([np.cos(t), np.sin(t)], axis=1)
    lower = np.stack([1.0 - np.cos(t), 0.5 - np.sin(t)], axis=1)
    x = np.concatenate([upper, lower]) + rng.normal(0.0, noise, (n, 2))
    y = np.concatenate([np.ones(n // 2), -np.ones(n // 2)])
    x = (x - x.mean(axis=0)) / x.std(axis=0)
    return x, y


def phi(name, z):
    if name == "tanh":
        return np.tanh(z)
    if name == "relu":
        return np.maximum(z, 0.0)
    return 1.0 / (1.0 + np.exp(-z))


def dphi(name, z):
    if name == "tanh":
        return 1.0 - np.tanh(z) ** 2
    if name == "relu":
        return (z > 0).astype(float)
    s = 1.0 / (1.0 + np.exp(-z))
    return s * (1.0 - s)


def init_weights(depth, rng, name):
    """Stem 2 -> WIDTH, depth-2 square layers, head WIDTH -> 1. He scale for ReLU, Xavier-like otherwise."""
    kappa = 2.0 if name == "relu" else 1.0
    weights = [rng.normal(0.0, np.sqrt(1.0 / 2.0), (WIDTH, 2))]
    for _ in range(2, depth):
        weights.append(rng.normal(0.0, np.sqrt(kappa / WIDTH), (WIDTH, WIDTH)))
    weights.append(rng.normal(0.0, np.sqrt(1.0 / WIDTH), (1, WIDTH)))
    biases = [np.zeros(WIDTH) for _ in range(depth - 1)] + [np.zeros(1)]
    return weights, biases


def forward(weights, biases, x, residual, beta, name):
    """Returns the output of the head and the list of z_1..z_{L-1}."""
    depth = len(weights)
    z = x @ weights[0].T + biases[0]
    zs = [z]
    for layer in range(1, depth - 1):
        h = phi(name, z) @ weights[layer].T + biases[layer]
        z = z + beta * h if residual else h
        zs.append(z)
    out = phi(name, z) @ weights[depth - 1].T + biases[depth - 1]
    return out[:, 0], zs


def loss_and_grads(weights, biases, x, y, residual, beta, name):
    """Mean logistic loss log(1 + exp(-y out)) and its gradient by backpropagation."""
    depth = len(weights)
    n = len(y)
    out, zs = forward(weights, biases, x, residual, beta, name)
    margin = -y * out
    loss = float(np.mean(np.logaddexp(0.0, margin)))
    d_out = (-y * 0.5 * (1.0 + np.tanh(margin / 2.0))) / n  # -y * sigmoid(margin) / n, overflow-safe
    gw = [None] * depth
    gb = [None] * depth
    gw[depth - 1] = d_out[None, :] @ phi(name, zs[-1])
    gb[depth - 1] = np.array([d_out.sum()])
    delta = (d_out[:, None] @ weights[depth - 1]) * dphi(name, zs[-1])  # dL/dz_{L-1}
    for layer in range(depth - 2, -1, -1):
        if layer == 0:
            gw[0] = delta.T @ x
            gb[0] = delta.sum(axis=0)
            break
        a_prev = phi(name, zs[layer - 1])
        scale = beta if residual else 1.0
        gw[layer] = scale * (delta.T @ a_prev)
        gb[layer] = scale * delta.sum(axis=0)
        branch = (delta @ weights[layer]) * dphi(name, zs[layer - 1])
        delta = delta + beta * branch if residual else branch
    return loss, gw, gb


def train(weights, biases, x, y, residual, beta, name):
    """Full-batch Adam. Returns the training losses recorded every RECORD_EVERY steps (including step 0 and the last)."""
    params = weights + biases
    m = [np.zeros_like(p) for p in params]
    v = [np.zeros_like(p) for p in params]
    record = []
    for step in range(STEPS + 1):
        loss, gw, gb = loss_and_grads(weights, biases, x, y, residual, beta, name)
        if step % RECORD_EVERY == 0:
            record.append(loss)
        if step == STEPS:
            break
        t = step + 1
        for i, g in enumerate(gw + gb):
            m[i] = 0.9 * m[i] + 0.1 * g
            v[i] = 0.999 * v[i] + 0.001 * g * g
            params[i] -= LR * (m[i] / (1 - 0.9**t)) / (np.sqrt(v[i] / (1 - 0.999**t)) + 1e-8)
    return record


def filter_normalised_direction(weights, rng):
    """Random Gaussian direction whose every row (a "filter") has the norm of the same row of the trained weights."""
    direction = []
    for w in weights:
        d = rng.normal(size=w.shape)
        d *= np.linalg.norm(w, axis=1, keepdims=True) / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-12)
        direction.append(d)
    return direction


def mean_loss(weights, biases, x, y, residual, beta, name):
    out, _ = forward(weights, biases, x, residual, beta, name)
    return float(np.mean(np.logaddexp(0.0, -y * out)))


def slice_surface(weights, biases, x, y, residual, beta, name, dir_seed):
    """GRID x GRID losses on [-HALF, HALF]^2; row j is the second coordinate, column i the first."""
    rng = np.random.default_rng(dir_seed)
    d1 = filter_normalised_direction(weights, rng)
    d2 = filter_normalised_direction(weights, rng)
    axis = np.linspace(-HALF, HALF, GRID)
    surface = np.zeros((GRID, GRID))
    for j, b in enumerate(axis):
        for i, a in enumerate(axis):
            moved = [w + a * p + b * q for w, p, q in zip(weights, d1, d2)]
            surface[j, i] = mean_loss(moved, biases, x, y, residual, beta, name)
    return np.minimum(np.nan_to_num(surface, nan=LOSS_CAP, posinf=LOSS_CAP), LOSS_CAP)


def sig(values, digits=DECIMALS_SIG):
    return [float(f"{v:.{digits}g}") for v in np.asarray(values).ravel()]


def build(name, activation, depth, data_seed, init_seed, dir_seed):
    x, y = make_moons(N_DATA, np.random.default_rng(data_seed))
    variants = [("plain", False, 1.0)] + [("residual", True, beta) for beta in BETAS]
    curves = []
    surfaces = []
    for kind, residual, beta in variants:
        # Same initial weights for every version: only the architecture changes.
        weights, biases = init_weights(depth, np.random.default_rng(init_seed), activation)
        curves.append(train(weights, biases, x, y, residual, beta, activation))
        out, _ = forward(weights, biases, x, residual, beta, activation)
        surface = slice_surface(weights, biases, x, y, residual, beta, activation, dir_seed)
        center = surface[GRID // 2, GRID // 2]
        surfaces.append(
            {
                "kind": kind,
                "beta": beta,
                "finalLoss": float(curves[-1][-1]),
                "accuracy": float(np.mean(np.sign(out) == y)),
                "center": float(center),
                "median": float(np.median(surface)),
                "loss": sig(surface),
            }
        )
    frames = []
    for k in range(len(curves[0])):
        frames.append(
            {
                "epoch": k * RECORD_EVERY,
                "trainLoss": float(f"{curves[0][k]:.6g}"),
                "residual": [float(f"{curves[1 + b][k]:.6g}") for b in range(len(BETAS))],
            }
        )
    return {
        "lab": LAB_ID,
        "scenario": name,
        "seed": init_seed,
        "version": VERSION,
        "meta": {
            "activation": activation,
            "depth": depth,
            "width": WIDTH,
            "nData": N_DATA,
            "steps": STEPS,
            "learningRate": LR,
            "optimizer": "adam",
            "betas": BETAS,
            "gridSize": GRID,
            "halfRange": HALF,
            "dataSeed": data_seed,
            "directionSeed": dir_seed,
            "surfaces": {"plain": surfaces[0], "residual": surfaces[1:]},
        },
        "frames": frames,
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with np.errstate(over="ignore", invalid="ignore"):
        for name, (activation, depth, data_seed, init_seed, dir_seed) in SCENARIOS.items():
            data = build(name, activation, depth, data_seed, init_seed, dir_seed)
            path = OUT_DIR / f"{name}.json"
            path.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
            s = data["meta"]["surfaces"]
            summary = ", ".join(
                f"{label} loss {surface['finalLoss']:.4f} acc {surface['accuracy']:.2f} median {surface['median']:.3g}"
                for label, surface in [("plain", s["plain"])] + [(f"res b={r['beta']}", r) for r in s["residual"]]
            )
            print(f"{name}: {path.stat().st_size} bytes; {summary}")


if __name__ == "__main__":
    main()
