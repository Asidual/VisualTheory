"""Precomputes the polynomial-regression fits of the `overfitting` lab (lesson 3.1).

For each of three datasets of increasing difficulty (more noise, fewer points) it fits polynomials of
degree 1..15 by ordinary least squares and writes `public/data/overfitting/{easy,medium,hard}.json`
in the PrecomputedFile format (`src/components/lab-kit/precomputed.ts`).

Only NumPy is used and every random draw comes from a fixed seed, so the output is reproducible:

    .venv/Scripts/python scripts/precompute/overfitting.py

Per frame (one frame per degree; `epoch` holds the degree):
  trainLoss, valLoss   mean squared error on the training / validation points
  coeffs               polynomial coefficients c_0..c_d (ascending powers of x)
  weightNorm           Euclidean norm of the coefficients
  bias2, variance      exact bias^2 and variance of the estimator (fixed design, noise averaged out),
                       averaged over a grid of 201 inputs in [-1, 1]; expected error = sigma^2 + bias2 + variance
"""
import json
from pathlib import Path

import numpy as np

LAB_ID = "overfitting"
VERSION = 1
DEGREES = range(1, 16)
N_VAL = 50
GRID = np.linspace(-1.0, 1.0, 201)
DECIMALS = 6  # data points are rounded before fitting, so a reader that refits gets identical numbers

# name -> (seed, number of training points, noise standard deviation)
SCENARIOS = {
    "easy": (20, 60, 0.12),
    "medium": (8, 28, 0.25),
    "hard": (204, 18, 0.40),
}

OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "data" / LAB_ID


def target(x):
    """The unknown function the data come from: y = f(x) + noise."""
    return np.sin(2.6 * x + 0.6) + 0.3 * x


def vander(x, degree):
    return np.vander(x, degree + 1, increasing=True)


def fit(x, y, degree):
    coeffs, *_ = np.linalg.lstsq(vander(x, degree), y, rcond=None)
    return coeffs


def predict(coeffs, x):
    return vander(x, len(coeffs) - 1) @ coeffs


def mse(a, b):
    return float(np.mean((a - b) ** 2))


def bias_variance(x_train, sigma, degree):
    """Exact bias^2 and variance for the fixed design `x_train` (only the noise is random).

    The least-squares prediction is linear in y: y_hat(x) = h(x) . y with h(x) = Phi(x) pinv(Phi_train).
    With y = f(x_train) + eps and eps ~ (0, sigma^2 I):
        E[y_hat(x)]   = h(x) . f(x_train)          -> bias(x) = E[y_hat(x)] - f(x)
        Var[y_hat(x)] = sigma^2 * ||h(x)||^2
    """
    hat = vander(GRID, degree) @ np.linalg.pinv(vander(x_train, degree))
    bias = hat @ target(x_train) - target(GRID)
    return float(np.mean(bias**2)), float(sigma**2 * np.mean(np.sum(hat**2, axis=1)))


def build(name, seed, n_train, sigma):
    rng = np.random.default_rng(seed)
    # Training inputs: an evenly spaced grid with a small random jitter (no big gaps, so the
    # U-shape is clean); validation inputs: uniform in [-1, 1].
    x = np.clip(np.linspace(-1, 1, n_train) + rng.uniform(-0.5, 0.5, n_train) * (2 / n_train), -1, 1)
    y = target(x) + rng.normal(0, sigma, n_train)
    xv = rng.uniform(-1, 1, N_VAL)
    yv = target(xv) + rng.normal(0, sigma, N_VAL)
    x, y, xv, yv = (np.round(a, DECIMALS) for a in (x, y, xv, yv))

    frames = []
    for degree in DEGREES:
        coeffs = fit(x, y, degree)
        bias2, variance = bias_variance(x, sigma, degree)
        frames.append(
            {
                "epoch": degree,
                "trainLoss": mse(predict(coeffs, x), y),
                "valLoss": mse(predict(coeffs, xv), yv),
                "coeffs": [float(c) for c in coeffs],
                "weightNorm": float(np.linalg.norm(coeffs)),
                "bias2": bias2,
                "variance": variance,
            }
        )

    best = min(frames, key=lambda f: f["valLoss"])["epoch"]
    probe = np.array([-1.0, -0.5, 0.0, 0.5, 1.0])
    return {
        "lab": LAB_ID,
        "scenario": name,
        "seed": seed,
        "version": VERSION,
        "meta": {
            "target": "sin(2.6 x + 0.6) + 0.3 x",
            "targetProbe": {"x": probe.tolist(), "y": target(probe).tolist()},
            "sigma": sigma,
            "noiseFloor": sigma**2,
            "nTrain": n_train,
            "nVal": N_VAL,
            "bestDegree": best,
            "train": {"x": x.tolist(), "y": y.tolist()},
            "val": {"x": xv.tolist(), "y": yv.tolist()},
        },
        "frames": frames,
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, (seed, n_train, sigma) in SCENARIOS.items():
        data = build(name, seed, n_train, sigma)
        path = OUT_DIR / f"{name}.json"
        path.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"{name}: {path.stat().st_size} bytes, best degree {data['meta']['bestDegree']}")


if __name__ == "__main__":
    main()
