"""Trains the small CNN of the `mnist-live` lab (lesson 4.4) and exports it for plain-TypeScript inference.

Network (all convolutions "valid", stride 1, no padding; ReLU after each convolution; 2 x 2 max pooling):

    input 1 x 28 x 28
    conv1  8 filters 5 x 5      -> 8 x 24 x 24, ReLU
    pool1  max 2 x 2            -> 8 x 12 x 12
    conv2 16 filters 8 x 5 x 5  -> 16 x 8 x 8, ReLU
    pool2  max 2 x 2            -> 16 x 4 x 4  (flattened in channel, row, column order: 256 values)
    dense  256 -> 10 logits, softmax

NumPy only, fixed seed, vectorised im2col (`sliding_window_view`) and a hand-written backward pass; Adam with a cosine
learning-rate schedule, no data augmentation (the point of the lab is that the net only knows centred digits). MNIST is downloaded once into
a cache folder OUTSIDE the repository (the system temp directory), so nothing here is ever committed:

    .venv/Scripts/python -I scripts/precompute/mnist-live.py

Writes `public/data/mnist-live/`:
  weights.json   the deployed network. Weights are rounded to 4 decimals; every number below (accuracy, the
                 Python probabilities of the samples) is computed in float64 FROM THE ROUNDED WEIGHTS, so a
                 TypeScript forward pass reproduces them to ~1e-7.
  accuracy.json  test accuracy, per-class accuracy, accuracy when the test digits are shifted off-centre,
                 and the statistics of MNIST that justify the preprocessing used in the browser.
  curve.json     per-epoch training curve (epoch 0 = the untrained network).
  samples.json   16 test digits for the sample buttons (10 clean ones, 6 ambiguous ones), with the Python
                 logits / probabilities to compare with.

Weight layout (same as PyTorch): conv1.w[o][u * 5 + v]; conv2.w[o][c * 25 + u * 5 + v]; dense.w[k][c * 16 + y * 4 + x].
"""
import gzip
import hashlib
import json
import struct
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

LAB_ID = "mnist-live"
VERSION = 1
SEED = 4404
EPOCHS = 10
BATCH = 128
LEARNING_RATE = 1e-3  # peak value of a cosine schedule that ends at LEARNING_RATE_END
LEARNING_RATE_END = 3e-5
DECIMALS = 4  # weights are rounded to this many decimals before everything is evaluated
SAMPLE_DECIMALS = 7

BASE_URL = "https://storage.googleapis.com/cvdf-datasets/mnist/"
FILES = {
    "train_images": ("train-images-idx3-ubyte.gz", 60000),
    "train_labels": ("train-labels-idx1-ubyte.gz", 60000),
    "test_images": ("t10k-images-idx3-ubyte.gz", 10000),
    "test_labels": ("t10k-labels-idx1-ubyte.gz", 10000),
}
CACHE_DIR = Path(tempfile.gettempdir()) / "visual-theory-mnist"
OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "data" / LAB_ID

C1, C2, K = 8, 16, 5  # filters of conv1, filters of conv2, kernel size
SHIFTS = (0, 1, 2, 3, 4, 5, 6)  # horizontal shifts (pixels to the right) used for the robustness table

# (true class, rival class): ambiguous samples are picked among the test digits of the first class
# whose two largest probabilities are exactly these two classes.
AMBIGUOUS_PAIRS = ((4, 9), (7, 1), (3, 5), (9, 4), (2, 7), (8, 3))


# ---------------------------------------------------------------------------------------------------
# Data
# ---------------------------------------------------------------------------------------------------
def download(name: str) -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    path = CACHE_DIR / name
    if not path.exists() or path.stat().st_size == 0:
        print(f"downloading {BASE_URL + name}")
        with urllib.request.urlopen(BASE_URL + name, timeout=120) as response:
            data = response.read()
        path.write_bytes(data)
    return path


def read_idx(path: Path, expected_count: int, images: bool) -> np.ndarray:
    raw = gzip.decompress(path.read_bytes())
    if images:
        magic, count, rows, cols = struct.unpack(">IIII", raw[:16])
        if (magic, rows, cols) != (2051, 28, 28):
            raise ValueError(f"{path.name}: not an MNIST image file")
        array = np.frombuffer(raw, dtype=np.uint8, offset=16).reshape(count, rows, cols)
    else:
        magic, count = struct.unpack(">II", raw[:8])
        if magic != 2049:
            raise ValueError(f"{path.name}: not an MNIST label file")
        array = np.frombuffer(raw, dtype=np.uint8, offset=8)
    if count != expected_count or len(array) != expected_count:
        raise ValueError(f"{path.name}: expected {expected_count} items, found {count}")
    return array


def load_mnist():
    out = {}
    for key, (name, count) in FILES.items():
        out[key] = read_idx(download(name), count, images="images" in key)
    return out["train_images"], out["train_labels"], out["test_images"], out["test_labels"]


# ---------------------------------------------------------------------------------------------------
# Network
# ---------------------------------------------------------------------------------------------------
def init_params(rng: np.random.Generator) -> dict:
    """He initialisation (normal with variance 2 / fan_in), zero biases."""
    return {
        "w1": rng.normal(0.0, np.sqrt(2.0 / (K * K)), (C1, K * K)),
        "b1": np.zeros(C1),
        "w2": rng.normal(0.0, np.sqrt(2.0 / (C1 * K * K)), (C2, C1 * K * K)),
        "b2": np.zeros(C2),
        "wd": rng.normal(0.0, np.sqrt(2.0 / (C2 * 16)), (10, C2 * 16)),
        "bd": np.zeros(10),
    }


def maxpool(a):
    """2 x 2 max pooling on (B, H, W, C). Returns the pooled map and the index (0..3) of the winner in each window."""
    b, h, w, c = a.shape
    windows = a.reshape(b, h // 2, 2, w // 2, 2, c).transpose(0, 1, 3, 5, 2, 4).reshape(b, h // 2, w // 2, c, 4)
    index = windows.argmax(axis=-1)
    return np.take_along_axis(windows, index[..., None], axis=-1)[..., 0], index


def unpool(grad, index):
    """Backward pass of maxpool: the gradient goes to the winner of each window only."""
    b, h2, w2, c = grad.shape
    windows = np.zeros((b, h2, w2, c, 4), dtype=grad.dtype)
    np.put_along_axis(windows, index[..., None], grad[..., None], axis=-1)
    return windows.reshape(b, h2, w2, c, 2, 2).transpose(0, 1, 4, 2, 5, 3).reshape(b, h2 * 2, w2 * 2, c)


def forward(params, x, keep=False):
    """x: (B, 28, 28) floats in [0, 1]. Returns logits (B, 10) and, if keep, the cache used by backward."""
    b = x.shape[0]
    p1 = sliding_window_view(x, (K, K), axis=(1, 2)).reshape(b * 24 * 24, K * K)
    z1 = (p1 @ params["w1"].T + params["b1"]).reshape(b, 24, 24, C1)
    a1 = np.maximum(z1, 0)
    q1, i1 = maxpool(a1)  # (B, 12, 12, 8)
    # windows over the two spatial axes, channels kept in front of the window: (B, 8, 8, C1, 5, 5) -> (c, u, v) order
    p2 = sliding_window_view(q1, (K, K), axis=(1, 2)).reshape(b * 8 * 8, C1 * K * K)
    z2 = (p2 @ params["w2"].T + params["b2"]).reshape(b, 8, 8, C2)
    a2 = np.maximum(z2, 0)
    q2, i2 = maxpool(a2)  # (B, 4, 4, 16)
    flat = q2.transpose(0, 3, 1, 2).reshape(b, C2 * 16)  # (c, y, x) order
    logits = flat @ params["wd"].T + params["bd"]
    if not keep:
        return logits
    return logits, (p1, z1, i1, p2, z2, i2, flat)


def softmax(z):
    e = np.exp(z - z.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


def cross_entropy(logits, y):
    z = logits - logits.max(axis=1, keepdims=True)
    log_p = z - np.log(np.exp(z).sum(axis=1, keepdims=True))
    return float(-log_p[np.arange(len(y)), y].mean())


def backward(params, cache, logits, y):
    p1, z1, i1, p2, z2, i2, flat = cache
    b = len(y)
    dlogits = softmax(logits)
    dlogits[np.arange(b), y] -= 1.0
    dlogits /= b
    grads = {"wd": dlogits.T @ flat, "bd": dlogits.sum(axis=0)}
    dflat = dlogits @ params["wd"]  # (B, 256)
    dq2 = dflat.reshape(b, C2, 4, 4).transpose(0, 2, 3, 1)
    dz2 = unpool(dq2, i2) * (z2 > 0)  # (B, 8, 8, 16)
    dz2_flat = dz2.reshape(b * 64, C2)
    grads["w2"] = dz2_flat.T @ p2
    grads["b2"] = dz2_flat.sum(axis=0)
    dp2 = (dz2_flat @ params["w2"]).reshape(b, 8, 8, C1, K, K)
    dq1 = np.zeros((b, 12, 12, C1), dtype=dz2.dtype)
    for u in range(K):
        for v in range(K):
            dq1[:, u : u + 8, v : v + 8, :] += dp2[:, :, :, :, u, v]
    dz1 = unpool(dq1, i1) * (z1 > 0)  # (B, 24, 24, 8)
    dz1_flat = dz1.reshape(b * 576, C1)
    grads["w1"] = dz1_flat.T @ p1
    grads["b1"] = dz1_flat.sum(axis=0)
    return grads


def evaluate(params, x, y, chunk=1000):
    losses, correct = 0.0, 0
    for start in range(0, len(x), chunk):
        logits = forward(params, x[start : start + chunk])
        losses += cross_entropy(logits, y[start : start + chunk]) * len(logits)
        correct += int((logits.argmax(axis=1) == y[start : start + chunk]).sum())
    return losses / len(x), correct / len(x)


def train(x_train, y_train, x_test, y_test, rng):
    params = {k: v.astype(np.float32) for k, v in init_params(rng).items()}
    m = {k: np.zeros_like(v) for k, v in params.items()}
    s = {k: np.zeros_like(v) for k, v in params.items()}
    beta1, beta2, eps = 0.9, 0.999, 1e-8
    step = 0
    total_steps = EPOCHS * -(-len(x_train) // BATCH)
    test_loss, test_acc = evaluate(params, x_test, y_test)
    curve = [{"epoch": 0, "trainLoss": None, "trainAccuracy": None, "testLoss": test_loss, "testAccuracy": test_acc}]
    print(f"epoch 0  test loss {test_loss:.4f}  test acc {test_acc:.4f}")
    n = len(x_train)
    for epoch in range(1, EPOCHS + 1):
        started = time.time()
        order = rng.permutation(n)
        loss_sum, correct = 0.0, 0
        for start in range(0, n, BATCH):
            idx = order[start : start + BATCH]
            xb, yb = x_train[idx], y_train[idx]
            logits, cache = forward(params, xb, keep=True)
            loss_sum += cross_entropy(logits, yb) * len(yb)
            correct += int((logits.argmax(axis=1) == yb).sum())
            grads = backward(params, cache, logits, yb)
            step += 1
            lr = LEARNING_RATE_END + 0.5 * (LEARNING_RATE - LEARNING_RATE_END) * (1 + np.cos(np.pi * (step - 1) / total_steps))
            for k in params:
                g = grads[k].astype(np.float32)
                m[k] = beta1 * m[k] + (1 - beta1) * g
                s[k] = beta2 * s[k] + (1 - beta2) * g * g
                m_hat = m[k] / (1 - beta1**step)
                s_hat = s[k] / (1 - beta2**step)
                params[k] -= (lr * m_hat / (np.sqrt(s_hat) + eps)).astype(np.float32)
        test_loss, test_acc = evaluate(params, x_test, y_test)
        curve.append(
            {
                "epoch": epoch,
                "trainLoss": loss_sum / n,
                "trainAccuracy": correct / n,
                "testLoss": test_loss,
                "testAccuracy": test_acc,
            }
        )
        print(
            f"epoch {epoch}  train loss {loss_sum / n:.4f}  train acc {correct / n:.4f}  "
            f"test loss {test_loss:.4f}  test acc {test_acc:.4f}  ({time.time() - started:.0f} s)"
        )
    return params, curve


# ---------------------------------------------------------------------------------------------------
# Statistics of MNIST that justify the preprocessing
# ---------------------------------------------------------------------------------------------------
def preprocessing_statistics(images: np.ndarray) -> dict:
    """Bounding box and centre of mass (pixel-index coordinates) of the training digits."""
    img = images.astype(np.float64)
    mass = img.sum(axis=(1, 2))
    ys, xs = np.mgrid[0:28, 0:28]
    cx = (img * xs).sum(axis=(1, 2)) / mass
    cy = (img * ys).sum(axis=(1, 2)) / mass
    ink = images > 25
    cols = ink.any(axis=1)
    rows = ink.any(axis=2)
    first_c = cols.argmax(axis=1)
    last_c = 27 - cols[:, ::-1].argmax(axis=1)
    first_r = rows.argmax(axis=1)
    last_r = 27 - rows[:, ::-1].argmax(axis=1)
    box_w = last_c - first_c + 1
    box_h = last_r - first_r + 1
    longest = np.maximum(box_w, box_h)
    return {
        "centreOfMassMean": [round(float(cx.mean()), 3), round(float(cy.mean()), 3)],
        "centreOfMassStd": [round(float(cx.std()), 3), round(float(cy.std()), 3)],
        "longestSideMean": round(float(longest.mean()), 3),
        "longestSideShareAtMost20": round(float((longest <= 20).mean()), 4),
        "inkThreshold": 25,
        "meanInkFraction": round(float((images > 25).mean()), 4),
    }


# ---------------------------------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------------------------------
def shift_right(images: np.ndarray, d: int) -> np.ndarray:
    out = np.zeros_like(images)
    if d == 0:
        return images.copy()
    out[:, :, d:] = images[:, :, :-d]
    return out


def rounded_params(params) -> dict:
    return {k: np.round(v.astype(np.float64), DECIMALS) for k, v in params.items()}


def layer_sums(params, image):
    """Sums of the post-ReLU conv1, pool1, post-ReLU conv2 and pool2 maps of one image (float64)."""
    x = image[None].astype(np.float64) / 255.0
    p1 = sliding_window_view(x, (K, K), axis=(1, 2)).reshape(576, K * K)
    a1 = np.maximum((p1 @ params["w1"].T + params["b1"]).reshape(1, 24, 24, C1), 0)
    q1, _ = maxpool(a1)
    p2 = sliding_window_view(q1, (K, K), axis=(1, 2)).reshape(64, C1 * K * K)
    a2 = np.maximum((p2 @ params["w2"].T + params["b2"]).reshape(1, 8, 8, C2), 0)
    q2, _ = maxpool(a2)
    return [float(a1.sum()), float(q1.sum()), float(a2.sum()), float(q2.sum())]


def pick_samples(params, x_test_u8, y_test):
    """Clean digits (first test image of each class predicted with p >= 0.99) and ambiguous ones."""
    x = x_test_u8.astype(np.float64) / 255.0
    logits = np.concatenate([forward(params, x[i : i + 1000]) for i in range(0, len(x), 1000)])
    probs = softmax(logits)
    order = np.argsort(-probs, axis=1)
    samples, used = [], set()

    for digit in range(10):
        for index in np.flatnonzero(y_test == digit):
            if order[index, 0] == digit and probs[index, digit] >= 0.99:
                samples.append(("clean", int(index)))
                used.add(int(index))
                break

    for true, rival in AMBIGUOUS_PAIRS:
        best, best_gap = None, None
        for index in np.flatnonzero(y_test == true):
            if int(index) in used or {int(order[index, 0]), int(order[index, 1])} != {true, rival}:
                continue
            p_true, p_rival = probs[index, true], probs[index, rival]
            if p_true + p_rival < 0.9 or min(p_true, p_rival) < 0.2:
                continue
            gap = abs(p_true - p_rival)
            if best is None or gap < best_gap:
                best, best_gap = int(index), gap
        if best is not None:
            samples.append(("ambiguous", best))
            used.add(best)
    return samples, probs


def main() -> int:
    print(f"cache folder (not committed): {CACHE_DIR}")
    try:
        train_u8, y_train_all, test_u8, y_test_all = load_mnist()
    except OSError as error:  # no network (URLError is an OSError) and nothing cached
        existing = [OUT_DIR / name for name in ("weights.json", "accuracy.json", "curve.json", "samples.json")]
        if all(path.exists() for path in existing):
            print(f"MNIST is not available ({error}): keeping the committed files in {OUT_DIR}")
            return 0
        raise
    y_train, y_test = y_train_all.astype(np.int64), y_test_all.astype(np.int64)
    x_train = train_u8.astype(np.float32) / 255.0
    x_test = test_u8.astype(np.float32) / 255.0

    rng = np.random.default_rng(SEED)
    started = time.time()
    params32, curve = train(x_train, y_train, x_test, y_test, rng)
    print(f"training took {time.time() - started:.0f} s")

    # The deployed network: rounded weights, everything below evaluated on it in float64.
    params = rounded_params(params32)
    x_test64 = test_u8.astype(np.float64) / 255.0
    loss, accuracy = evaluate(params, x_test64, y_test)
    print(f"deployed (rounded) network: test loss {loss:.4f}, test accuracy {accuracy:.4f}")

    logits = np.concatenate([forward(params, x_test64[i : i + 1000]) for i in range(0, len(x_test64), 1000)])
    predictions = logits.argmax(axis=1)
    per_class = [round(float((predictions[y_test == c] == c).mean()), 4) for c in range(10)]
    shifted = []
    for d in SHIFTS:
        _, acc = evaluate(params, shift_right(test_u8, d).astype(np.float64) / 255.0, y_test)
        shifted.append({"shift": d, "accuracy": round(acc, 4)})
        print(f"  digits shifted {d} px to the right: accuracy {acc:.4f}")

    selection, _ = pick_samples(params, test_u8, y_test)
    sample_list = []
    clean_count = amb_count = 0
    for kind, index in selection:
        image = test_u8[index]
        z = forward(params, image[None].astype(np.float64) / 255.0)[0]
        p = softmax(z[None])[0]
        if kind == "clean":
            sample_id = f"d{int(y_test[index])}"
            clean_count += 1
        else:
            amb_count += 1
            sample_id = f"a{amb_count}"
        sample_list.append(
            {
                "id": sample_id,
                "kind": kind,
                "testIndex": int(index),
                "label": int(y_test[index]),
                "prediction": int(z.argmax()),
                "pixels": [int(v) for v in image.reshape(-1)],
                "logits": [round(float(v), SAMPLE_DECIMALS) for v in z],
                "probabilities": [round(float(v), SAMPLE_DECIMALS) for v in p],
                "layerSums": [round(v, 5) for v in layer_sums(params, image)],
            }
        )
    print(f"samples: {clean_count} clean, {amb_count} ambiguous")
    for s in sample_list:
        top = np.argsort(-np.array(s["probabilities"]))[:2]
        print(f"  {s['id']} label {s['label']} -> {s['prediction']}  p{top[0]}={s['probabilities'][top[0]]:.3f} p{top[1]}={s['probabilities'][top[1]]:.3f}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    def write(name: str, payload: dict) -> None:
        path = OUT_DIR / name
        path.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
        size = path.stat().st_size
        print(f"wrote {path.relative_to(OUT_DIR.parents[2])} ({size / 1024:.1f} KB)")
        if size > 500 * 1024:
            raise RuntimeError(f"{name} is over the 500 KB budget")

    header = {"lab": LAB_ID, "version": VERSION, "seed": SEED}
    write(
        "weights.json",
        {
            **header,
            "decimals": DECIMALS,
            "architecture": {"conv1": [C1, 1, K, K], "conv2": [C2, C1, K, K], "dense": [10, C2 * 16]},
            "conv1": {"w": params["w1"].tolist(), "b": params["b1"].tolist()},
            "conv2": {"w": params["w2"].tolist(), "b": params["b2"].tolist()},
            "dense": {"w": params["wd"].tolist(), "b": params["bd"].tolist()},
        },
    )
    write(
        "accuracy.json",
        {
            **header,
            "nTrain": len(x_train),
            "nTest": len(x_test),
            "testAccuracy": round(accuracy, 4),
            "testLoss": round(loss, 4),
            "testErrors": int(round((1 - accuracy) * len(x_test))),
            "perClass": per_class,
            "shifted": shifted,
            "preprocessing": preprocessing_statistics(train_u8),
        },
    )
    write(
        "curve.json",
        {
            **header,
            "optimizer": "adam",
            "learningRate": LEARNING_RATE,
            "learningRateEnd": LEARNING_RATE_END,
            "schedule": "cosine",
            "batchSize": BATCH,
            "epochs": [
                {k: (None if v is None else (v if k == "epoch" else round(v, 5))) for k, v in row.items()} for row in curve
            ],
        },
    )
    write("samples.json", {**header, "samples": sample_list})
    return 0


if __name__ == "__main__":
    sys.exit(main())
