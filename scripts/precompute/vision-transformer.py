"""Trains the tiny Vision Transformer of the `vision-transformer` lab (lesson 7.8) and exports it for plain-TypeScript inference.

Model (pre-LayerNorm Transformer encoder, the block of lesson 7.4 without the causal mask):

    input 28 x 28, values in [0, 1]
    patches 7 x 7, row-major            -> 16 patches of 49 pixels (patch k = row k // 4, column k % 4)
    patch embedding (linear 49 -> d)    -> 16 tokens of size d = 32
    [CLS] token prepended               -> 17 tokens
    + learned position embeddings (17 x d)
    2 x block:  x = x + MHA(LN(x))      (2 heads, d_k = 16)
                x = x + MLP(LN(x))      (d -> 2d -> d, GELU, tanh approximation as in GPT-2)
    final LayerNorm on the [CLS] token, linear head d -> 10 logits, softmax

NumPy only, fixed seed. The backward pass is written by hand and CHECKED WITH CENTRAL FINITE DIFFERENCES before training
(the maximum relative error is printed; the script stops if it is above 1e-5). Adam with linear warm-up and cosine decay,
random translations of up to 3 pixels as the only data augmentation (without them the position embeddings of this tiny model
learn no neighbour structure: the script trains that variant too, and a variant without position embeddings, and reports both).
MNIST is downloaded once into a cache folder OUTSIDE the repository (the system temp directory):

    .venv/Scripts/python -I scripts/precompute/vision-transformer.py

Writes `public/data/vision-transformer/`:
  weights.json   the deployed model. Weights are rounded to 4 decimals; every number reported below (accuracy, the Python
                 logits of the samples, the position similarities) is computed in float64 FROM THE ROUNDED WEIGHTS, so a
                 TypeScript forward pass reproduces them to ~1e-7. Matrices are stored [in][out]: y = x W + b.
  accuracy.json  test accuracy, parameter counts, per-class accuracy, accuracy when the 16 patches are shuffled (position
                 embeddings kept in place) and statistics of the learned position embeddings.
  curve.json     per-epoch training curve (epoch 0 = the untrained model).
  samples.json   16 test digits for the sample buttons, with the Python logits / probabilities, the attention of [CLS]
                 for every layer and head, and the logits obtained after shuffling the patches.
"""
import gzip
import json
import math
import struct
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import numpy as np

LAB_ID = "vision-transformer"
VERSION = 1
SEED = 7808
EPOCHS = 20
BATCH = 128
LEARNING_RATE = 2e-3  # peak value, reached after WARMUP steps, then cosine decay to LEARNING_RATE_END
LEARNING_RATE_END = 5e-5
WARMUP = 300
WEIGHT_DECAY = 0.0  # decoupled (AdamW), applied to weight matrices, [CLS] and position embeddings, not to biases or LayerNorm
POS_INIT_STD = 0.02
SHIFT_AUGMENT = 3  # random translations of up to this many pixels in each direction during training (0 = none)
DECIMALS = 4  # weights are rounded to this many decimals before everything is evaluated
SAMPLE_DECIMALS = 7

IMAGE, P = 28, 7
GRID = IMAGE // P  # 4
N_PATCH = GRID * GRID  # 16
N = N_PATCH + 1  # 17 tokens with [CLS]
PIX = P * P  # 49
D, H, LAYERS = 32, 2, 2
DK = D // H
HID = 2 * D
CLASSES = 10
LN_EPS = 1e-5
SCALE = 1.0 / math.sqrt(DK)
GELU_C = math.sqrt(2.0 / math.pi)
GELU_A = 0.044715

N_SHUFFLES = 4  # fixed patch permutations used by the "shuffle the patches" experiment
GRADCHECK_TOLERANCE = 1e-5

BASE_URL = "https://storage.googleapis.com/cvdf-datasets/mnist/"
FILES = {
    "train_images": ("train-images-idx3-ubyte.gz", 60000),
    "train_labels": ("train-labels-idx1-ubyte.gz", 60000),
    "test_images": ("t10k-images-idx3-ubyte.gz", 10000),
    "test_labels": ("t10k-labels-idx1-ubyte.gz", 10000),
}
CACHE_DIR = Path(tempfile.gettempdir()) / "visual-theory-mnist"
OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "data" / LAB_ID

# (true class, rival class): ambiguous samples are test digits of the first class whose two largest probabilities are these two classes.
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
# Model
# ---------------------------------------------------------------------------------------------------
def layer_names(l: int) -> list:
    return [f"l{l}.{n}" for n in ("ln1.g", "ln1.b", "wq", "bq", "wk", "bk", "wv", "bv", "wo", "bo", "ln2.g", "ln2.b", "w1", "b1", "w2", "b2")]


def init_params(rng: np.random.Generator) -> dict:
    """Normal weights with variance 1 / fan_in (the two projections that write into the stream are halved), zero biases."""

    def dense(fan_in, fan_out, scale=1.0):
        return rng.normal(0.0, scale / math.sqrt(fan_in), (fan_in, fan_out))

    p = {
        "embed.w": dense(PIX, D),
        "embed.b": np.zeros(D),
        "cls": rng.normal(0.0, 0.02, D),
        "pos": rng.normal(0.0, POS_INIT_STD, (N, D)),
    }
    for l in range(LAYERS):
        p[f"l{l}.ln1.g"] = np.ones(D)
        p[f"l{l}.ln1.b"] = np.zeros(D)
        for name in ("q", "k", "v"):
            p[f"l{l}.w{name}"] = dense(D, D)
            p[f"l{l}.b{name}"] = np.zeros(D)
        p[f"l{l}.wo"] = dense(D, D, 0.5)
        p[f"l{l}.bo"] = np.zeros(D)
        p[f"l{l}.ln2.g"] = np.ones(D)
        p[f"l{l}.ln2.b"] = np.zeros(D)
        p[f"l{l}.w1"] = dense(D, HID)
        p[f"l{l}.b1"] = np.zeros(HID)
        p[f"l{l}.w2"] = dense(HID, D, 0.5)
        p[f"l{l}.b2"] = np.zeros(D)
    p["lnf.g"] = np.ones(D)
    p["lnf.b"] = np.zeros(D)
    p["head.w"] = dense(D, CLASSES)
    p["head.b"] = np.zeros(CLASSES)
    return p


def patchify(x: np.ndarray) -> np.ndarray:
    """(B, 28, 28) -> (B, 16, 49): patches in row-major order, pixels inside a patch in row-major order."""
    b = x.shape[0]
    return x.reshape(b, GRID, P, GRID, P).transpose(0, 1, 3, 2, 4).reshape(b, N_PATCH, PIX)


def layer_norm(x, g, b):
    mu = x.mean(-1, keepdims=True)
    xc = x - mu
    var = (xc * xc).mean(-1, keepdims=True)
    rstd = 1.0 / np.sqrt(var + LN_EPS)
    xhat = xc * rstd
    return xhat * g + b, (xhat, rstd, g)


def layer_norm_back(dy, cache):
    xhat, rstd, g = cache
    dxhat = dy * g
    dx = rstd * (dxhat - dxhat.mean(-1, keepdims=True) - xhat * (dxhat * xhat).mean(-1, keepdims=True))
    dg = (dy * xhat).reshape(-1, dy.shape[-1]).sum(0)
    db = dy.reshape(-1, dy.shape[-1]).sum(0)
    return dx, dg, db


def gelu(z):
    t = np.tanh(GELU_C * (z + GELU_A * z**3))
    return 0.5 * z * (1.0 + t)


def gelu_grad(z):
    t = np.tanh(GELU_C * (z + GELU_A * z**3))
    return 0.5 * (1.0 + t) + 0.5 * z * (1.0 - t * t) * GELU_C * (1.0 + 3.0 * GELU_A * z * z)


def softmax(z, axis=-1):
    e = np.exp(z - z.max(axis=axis, keepdims=True))
    return e / e.sum(axis=axis, keepdims=True)


def split_heads(t):
    b, n, _ = t.shape
    return t.reshape(b, n, H, DK).transpose(0, 2, 1, 3)


def merge_heads(t):
    b, _, n, _ = t.shape
    return t.transpose(0, 2, 1, 3).reshape(b, n, D)


def flat2d(t):
    return t.reshape(-1, t.shape[-1])


def forward(p, x, perm=None, keep=False, want_attention=False):
    """x: (B, 28, 28) floats in [0, 1]. perm: optional permutation of the 16 patches (the patch put in position i is
    patch perm[i]; the position embeddings stay where they are). Returns logits (B, 10), the cache for backward if keep,
    and the attention weights (LAYERS lists of (B, H, 17, 17)) if want_attention."""
    b = x.shape[0]
    patches = patchify(x)
    if perm is not None:
        patches = patches[:, perm]
    tok = patches @ p["embed.w"] + p["embed.b"]
    seq = np.concatenate([np.broadcast_to(p["cls"], (b, 1, D)), tok], axis=1) + p["pos"]
    caches, attentions = [], []
    for l in range(LAYERS):
        q_ = f"l{l}."
        h1, c1 = layer_norm(seq, p[q_ + "ln1.g"], p[q_ + "ln1.b"])
        q = split_heads(h1 @ p[q_ + "wq"] + p[q_ + "bq"])
        k = split_heads(h1 @ p[q_ + "wk"] + p[q_ + "bk"])
        v = split_heads(h1 @ p[q_ + "wv"] + p[q_ + "bv"])
        a = softmax((q @ k.transpose(0, 1, 3, 2)) * SCALE)
        om = merge_heads(a @ v)
        u = seq + om @ p[q_ + "wo"] + p[q_ + "bo"]
        h2, c2 = layer_norm(u, p[q_ + "ln2.g"], p[q_ + "ln2.b"])
        z1 = h2 @ p[q_ + "w1"] + p[q_ + "b1"]
        m = gelu(z1)
        seq_next = u + m @ p[q_ + "w2"] + p[q_ + "b2"]
        if keep:
            caches.append((h1, c1, q, k, v, a, om, h2, c2, z1, m))
        if want_attention:
            attentions.append(a)
        seq = seq_next
    cls_final, cf = layer_norm(seq[:, 0], p["lnf.g"], p["lnf.b"])
    logits = cls_final @ p["head.w"] + p["head.b"]
    cache = (patches, caches, cf, cls_final) if keep else None
    return logits, cache, attentions


def cross_entropy(logits, y):
    z = logits - logits.max(axis=1, keepdims=True)
    log_p = z - np.log(np.exp(z).sum(axis=1, keepdims=True))
    return float(-log_p[np.arange(len(y)), y].mean())


def backward(p, cache, logits, y):
    """Hand-written gradient of the mean cross-entropy with respect to every parameter."""
    patches, caches, cf, cls_final = cache
    b = len(y)
    g = {}
    dlogits = softmax(logits)
    dlogits[np.arange(b), y] -= 1.0
    dlogits /= b
    g["head.w"] = cls_final.T @ dlogits
    g["head.b"] = dlogits.sum(0)
    dcls_final = dlogits @ p["head.w"].T
    dcls, g["lnf.g"], g["lnf.b"] = layer_norm_back(dcls_final, cf)
    dseq = np.zeros((b, N, D), dtype=dcls.dtype)
    dseq[:, 0] = dcls
    for l in reversed(range(LAYERS)):
        q_ = f"l{l}."
        h1, c1, q, k, v, a, om, h2, c2, z1, m = caches[l]
        # seq_next = u + MLP(LN(u))
        g[q_ + "w2"] = flat2d(m).T @ flat2d(dseq)
        g[q_ + "b2"] = flat2d(dseq).sum(0)
        dm = dseq @ p[q_ + "w2"].T
        dz1 = dm * gelu_grad(z1)
        g[q_ + "w1"] = flat2d(h2).T @ flat2d(dz1)
        g[q_ + "b1"] = flat2d(dz1).sum(0)
        dh2 = dz1 @ p[q_ + "w1"].T
        du_ln, g[q_ + "ln2.g"], g[q_ + "ln2.b"] = layer_norm_back(dh2, c2)
        du = dseq + du_ln
        # u = seq + MHA(LN(seq))
        g[q_ + "wo"] = flat2d(om).T @ flat2d(du)
        g[q_ + "bo"] = flat2d(du).sum(0)
        do = split_heads(du @ p[q_ + "wo"].T)
        da = do @ v.transpose(0, 1, 3, 2)
        dv = a.transpose(0, 1, 3, 2) @ do
        ds = a * (da - (da * a).sum(-1, keepdims=True)) * SCALE
        dq = ds @ k
        dk = ds.transpose(0, 1, 3, 2) @ q
        dq, dk, dv = merge_heads(dq), merge_heads(dk), merge_heads(dv)
        dh1 = 0
        for name, grad in (("q", dq), ("k", dk), ("v", dv)):
            g[q_ + "w" + name] = flat2d(h1).T @ flat2d(grad)
            g[q_ + "b" + name] = flat2d(grad).sum(0)
            dh1 = dh1 + grad @ p[q_ + "w" + name].T
        dx_ln, g[q_ + "ln1.g"], g[q_ + "ln1.b"] = layer_norm_back(dh1, c1)
        dseq = du + dx_ln
    g["pos"] = dseq.sum(0)
    g["cls"] = dseq[:, 0].sum(0)
    dtok = dseq[:, 1:]
    g["embed.w"] = flat2d(patches).T @ flat2d(dtok)
    g["embed.b"] = flat2d(dtok).sum(0)
    return g


def count_parameters(p) -> int:
    return int(sum(v.size for v in p.values()))


def expected_parameters() -> dict:
    """The counts of lesson 7.4 (12d^2 + 13d for MLP width 4d) redone for an MLP of width 2d."""
    attention = 4 * D * D + 4 * D
    mlp = D * HID + HID + HID * D + D
    layer_norm_ = 2 * 2 * D
    block = attention + mlp + layer_norm_
    parts = {
        "patchEmbedding": PIX * D + D,
        "cls": D,
        "positions": N * D,
        "blocks": LAYERS * block,
        "finalLayerNorm": 2 * D,
        "head": D * CLASSES + CLASSES,
    }
    return {"attentionPerBlock": attention, "mlpPerBlock": mlp, "layerNormPerBlock": layer_norm_, "blockTotal": block, **parts,
            "total": sum(parts.values())}


# ---------------------------------------------------------------------------------------------------
# Finite-difference check of the hand-written backward pass
# ---------------------------------------------------------------------------------------------------
def gradient_check(x_batch: np.ndarray, y_batch: np.ndarray, entries_per_tensor: int = 24) -> float:
    rng = np.random.default_rng(SEED + 1)
    params = init_params(rng)
    for k in params:  # make biases / gains / [CLS] non-trivial, so that no gradient is zero by construction
        if k.endswith(".b") or k.startswith("b") or ".b" in k:
            params[k] = rng.normal(0.0, 0.1, params[k].shape)
        if k.endswith(".g"):
            params[k] = 1.0 + rng.normal(0.0, 0.1, params[k].shape)
    params["cls"] = rng.normal(0.0, 0.5, D)
    params["pos"] = rng.normal(0.0, 0.5, (N, D))
    x = x_batch.astype(np.float64)

    def loss(pp):
        return cross_entropy(forward(pp, x)[0], y_batch)

    logits, cache, _ = forward(params, x, keep=True)
    grads = backward(params, cache, logits, y_batch)
    worst_rel, worst_abs, worst_name, checked = 0.0, 0.0, "", 0
    eps = 1e-5
    for name, value in params.items():
        flat = value.reshape(-1)
        picks = rng.choice(flat.size, size=min(entries_per_tensor, flat.size), replace=False)
        for i in picks:
            old = flat[i]
            flat[i] = old + eps
            up = loss(params)
            flat[i] = old - eps
            down = loss(params)
            flat[i] = old
            numeric = (up - down) / (2 * eps)
            analytic = grads[name].reshape(-1)[i]
            err = abs(analytic - numeric)
            scale = abs(analytic) + abs(numeric)
            checked += 1
            worst_abs = max(worst_abs, err)
            if scale > 1e-6:  # a relative error is meaningless for a gradient that is zero up to rounding
                rel = err / scale
                if rel > worst_rel:
                    worst_rel, worst_name = rel, name
    print(f"gradient check: {checked} entries over {len(params)} tensors, max relative error {worst_rel:.2e} (in {worst_name}), max absolute error {worst_abs:.2e}")
    if worst_rel > GRADCHECK_TOLERANCE:
        raise RuntimeError(f"hand-written backward pass disagrees with finite differences: {worst_rel:.2e}")
    return worst_rel


# ---------------------------------------------------------------------------------------------------
# Training
# ---------------------------------------------------------------------------------------------------
def evaluate(p, x, y, perm=None, chunk=500):
    losses, correct = 0.0, 0
    for start in range(0, len(x), chunk):
        logits = forward(p, x[start : start + chunk], perm=perm)[0]
        losses += cross_entropy(logits, y[start : start + chunk]) * len(logits)
        correct += int((logits.argmax(axis=1) == y[start : start + chunk]).sum())
    return losses / len(x), correct / len(x)


def augment_shift(xb: np.ndarray, rng, s: int) -> np.ndarray:
    """Random integer translations of each image by up to SHIFT_AUGMENT pixels (zero padding)."""
    padded = np.pad(xb, ((0, 0), (s, s), (s, s)))
    shifts = rng.integers(0, 2 * s + 1, size=(len(xb), 2))
    out = np.empty_like(xb)
    for i, (dy, dx) in enumerate(shifts):
        out[i] = padded[i, dy : dy + IMAGE, dx : dx + IMAGE]
    return out


def decayed(name: str) -> bool:
    return name in ("cls", "pos") or name.split(".")[-1] in ("w", "wq", "wk", "wv", "wo", "w1", "w2")


def learning_rate(step: int, total: int) -> float:
    if step <= WARMUP:
        return LEARNING_RATE * step / WARMUP
    progress = (step - WARMUP) / max(1, total - WARMUP)
    return LEARNING_RATE_END + 0.5 * (LEARNING_RATE - LEARNING_RATE_END) * (1 + math.cos(math.pi * progress))


def train(x_train, y_train, x_test, y_test, rng, shift=None, use_position=True, name=""):
    """Adam with warm-up and cosine decay. shift: translation augmentation in pixels (default SHIFT_AUGMENT);
    use_position=False trains the same model with the position embeddings frozen at zero (an ablation)."""
    shift = SHIFT_AUGMENT if shift is None else shift
    params = {k: v.astype(np.float32) for k, v in init_params(rng).items()}
    if not use_position:
        params["pos"][:] = 0
    m = {k: np.zeros_like(v) for k, v in params.items()}
    s = {k: np.zeros_like(v) for k, v in params.items()}
    beta1, beta2, eps = 0.9, 0.999, 1e-8
    step = 0
    n = len(x_train)
    total_steps = EPOCHS * -(-n // BATCH)
    test_loss, test_acc = evaluate(params, x_test, y_test)
    curve = [{"epoch": 0, "trainLoss": None, "trainAccuracy": None, "testLoss": test_loss, "testAccuracy": test_acc}]
    print(f"{name}epoch 0  test loss {test_loss:.4f}  test acc {test_acc:.4f}")
    for epoch in range(1, EPOCHS + 1):
        started = time.time()
        order = rng.permutation(n)
        loss_sum, correct = 0.0, 0
        for start in range(0, n, BATCH):
            idx = order[start : start + BATCH]
            xb, yb = x_train[idx], y_train[idx]
            if shift:
                xb = augment_shift(xb, rng, shift)
            logits, cache, _ = forward(params, xb, keep=True)
            loss_sum += cross_entropy(logits, yb) * len(yb)
            correct += int((logits.argmax(axis=1) == yb).sum())
            grads = backward(params, cache, logits, yb)
            if not use_position:
                grads["pos"] = np.zeros_like(grads["pos"])
            step += 1
            lr = learning_rate(step, total_steps)
            for k in params:
                grad = grads[k].astype(np.float32)
                m[k] = beta1 * m[k] + (1 - beta1) * grad
                s[k] = beta2 * s[k] + (1 - beta2) * grad * grad
                m_hat = m[k] / (1 - beta1**step)
                s_hat = s[k] / (1 - beta2**step)
                params[k] -= (lr * m_hat / (np.sqrt(s_hat) + eps)).astype(np.float32)
                if WEIGHT_DECAY and decayed(k):
                    params[k] -= np.float32(lr * WEIGHT_DECAY) * params[k]
        test_loss, test_acc = evaluate(params, x_test, y_test)
        curve.append({"epoch": epoch, "trainLoss": loss_sum / n, "trainAccuracy": correct / n, "testLoss": test_loss, "testAccuracy": test_acc})
        print(f"{name}epoch {epoch}  train loss {loss_sum / n:.4f}  train acc {correct / n:.4f}  test loss {test_loss:.4f}  test acc {test_acc:.4f}  ({time.time() - started:.0f} s)")
    return params, curve


# ---------------------------------------------------------------------------------------------------
# Analysis and export
# ---------------------------------------------------------------------------------------------------
def rounded_params(params) -> dict:
    return {k: np.round(v.astype(np.float64), DECIMALS) for k, v in params.items()}


def position_similarity(p) -> np.ndarray:
    """Cosine similarity between the learned position embeddings of the 16 patches (the [CLS] position is left out)."""
    e = p["pos"][1:]
    unit = e / np.linalg.norm(e, axis=1, keepdims=True)
    return unit @ unit.T


def similarity_statistics(sim: np.ndarray) -> dict:
    """Mean similarity of pairs of patches by Manhattan distance on the 4 x 4 grid."""
    rows, cols = np.divmod(np.arange(N_PATCH), GRID)
    dist = np.abs(rows[:, None] - rows[None, :]) + np.abs(cols[:, None] - cols[None, :])
    upper = np.triu(np.ones_like(sim, dtype=bool), k=1)
    out = {}
    for label, mask in (("distance1", dist == 1), ("distance2", dist == 2), ("distance3", dist == 3), ("distance4plus", dist >= 4)):
        out[label] = round(float(sim[mask & upper].mean()), 4)
    return out


def make_permutations(rng) -> list:
    perms = []
    while len(perms) < N_SHUFFLES:
        perm = rng.permutation(N_PATCH)
        if (perm == np.arange(N_PATCH)).any():  # derangements: every patch really changes place
            continue
        perms.append([int(v) for v in perm])
    return perms


def pick_samples(params, x_test_u8, y_test):
    """Clean digits (first test image of each class predicted with p >= 0.99) and ambiguous ones."""
    x = x_test_u8.astype(np.float64) / 255.0
    logits = np.concatenate([forward(params, x[i : i + 500])[0] for i in range(0, len(x), 500)])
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
            if p_true + p_rival < 0.9 or min(p_true, p_rival) < 0.1:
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

    counts = expected_parameters()
    print(f"expected parameters: {counts['total']} ({counts})")
    gradient_check_error = gradient_check(x_train[:4], y_train[:4])

    rng = np.random.default_rng(SEED)
    initial = init_params(np.random.default_rng(SEED))
    started = time.time()
    params32, curve = train(x_train, y_train, x_test, y_test, rng)
    print(f"training took {time.time() - started:.0f} s")
    assert count_parameters(params32) == counts["total"], (count_parameters(params32), counts["total"])

    # Two ablations with the same seed, the same initial weights and the same schedule.
    ablation_x64 = test_u8.astype(np.float64) / 255.0
    params_plain, _ = train(x_train, y_train, x_test, y_test, np.random.default_rng(SEED), shift=0, name="[no shifts] ")
    plain = rounded_params(params_plain)
    _, plain_acc = evaluate(plain, ablation_x64, y_test)
    plain_stats = similarity_statistics(position_similarity(plain))
    print(f"without shift augmentation: test accuracy {plain_acc:.4f}, position similarity {plain_stats}")
    params_nopos, _ = train(x_train, y_train, x_test, y_test, np.random.default_rng(SEED), use_position=False, name="[no positions] ")
    _, nopos_acc = evaluate(rounded_params(params_nopos), ablation_x64, y_test)
    print(f"without position embeddings: test accuracy {nopos_acc:.4f}")

    # The deployed model: rounded weights, everything below evaluated on it in float64.
    params = rounded_params(params32)
    x_test64 = test_u8.astype(np.float64) / 255.0
    loss, accuracy = evaluate(params, x_test64, y_test)
    print(f"deployed (rounded) model: test loss {loss:.4f}, test accuracy {accuracy:.4f}")

    logits_all = np.concatenate([forward(params, x_test64[i : i + 500])[0] for i in range(0, len(x_test64), 500)])
    predictions = logits_all.argmax(axis=1)
    per_class = [round(float((predictions[y_test == c] == c).mean()), 4) for c in range(10)]

    perm_rng = np.random.default_rng(SEED + 2)
    permutations = make_permutations(perm_rng)
    shuffled = []
    for i, perm in enumerate(permutations):
        _, acc = evaluate(params, x_test64, y_test, perm=np.array(perm))
        shuffled.append({"permutation": perm, "accuracy": round(acc, 4)})
        print(f"  patches shuffled with permutation {i}: test accuracy {acc:.4f}")
    mean_shuffled = float(np.mean([s["accuracy"] for s in shuffled]))

    sim = position_similarity(params)
    sim_initial = position_similarity({"pos": initial["pos"]})
    stats = similarity_statistics(sim)
    stats_initial = similarity_statistics(sim_initial)
    print(f"position similarity by distance (trained): {stats}")
    print(f"position similarity by distance (at initialisation): {stats_initial}")

    selection, _ = pick_samples(params, test_u8, y_test)
    sample_list = []
    clean_count = amb_count = 0
    for kind, index in selection:
        image = test_u8[index]
        x1 = image[None].astype(np.float64) / 255.0
        z, _, att = forward(params, x1, want_attention=True)
        z = z[0]
        pr = softmax(z[None])[0]
        zs = forward(params, x1, perm=np.array(permutations[0]))[0][0]
        ps = softmax(zs[None])[0]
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
                "probabilities": [round(float(v), SAMPLE_DECIMALS) for v in pr],
                "clsAttention": [[[round(float(w), SAMPLE_DECIMALS) for w in att[l][0, h, 0, 1:]] for h in range(H)] for l in range(LAYERS)],
                "shuffledPrediction": int(zs.argmax()),
                "shuffledLogits": [round(float(v), SAMPLE_DECIMALS) for v in zs],
                "shuffledProbabilities": [round(float(v), SAMPLE_DECIMALS) for v in ps],
            }
        )
    print(f"samples: {clean_count} clean, {amb_count} ambiguous")
    for s in sample_list:
        top = np.argsort(-np.array(s["probabilities"]))[:2]
        print(
            f"  {s['id']} test#{s['testIndex']} label {s['label']} -> {s['prediction']}  p{top[0]}={s['probabilities'][top[0]]:.3f} "
            f"p{top[1]}={s['probabilities'][top[1]]:.3f}  | shuffled -> {s['shuffledPrediction']}"
        )
    kept = sum(1 for s in sample_list if s["shuffledPrediction"] == s["prediction"])
    print(f"samples whose prediction survives the shuffle with permutation 0: {kept} / {len(sample_list)}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    def write(name: str, payload: dict) -> None:
        path = OUT_DIR / name
        path.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
        size = path.stat().st_size
        print(f"wrote {path.relative_to(OUT_DIR.parents[2])} ({size / 1024:.1f} KB)")
        if size > 500 * 1024:
            raise RuntimeError(f"{name} is over the 500 KB budget")

    header = {"lab": LAB_ID, "version": VERSION, "seed": SEED}
    layers = []
    for l in range(LAYERS):
        q_ = f"l{l}."
        layers.append(
            {
                "ln1": {"g": params[q_ + "ln1.g"].tolist(), "b": params[q_ + "ln1.b"].tolist()},
                "wq": params[q_ + "wq"].tolist(), "bq": params[q_ + "bq"].tolist(),
                "wk": params[q_ + "wk"].tolist(), "bk": params[q_ + "bk"].tolist(),
                "wv": params[q_ + "wv"].tolist(), "bv": params[q_ + "bv"].tolist(),
                "wo": params[q_ + "wo"].tolist(), "bo": params[q_ + "bo"].tolist(),
                "ln2": {"g": params[q_ + "ln2.g"].tolist(), "b": params[q_ + "ln2.b"].tolist()},
                "w1": params[q_ + "w1"].tolist(), "b1": params[q_ + "b1"].tolist(),
                "w2": params[q_ + "w2"].tolist(), "b2": params[q_ + "b2"].tolist(),
            }
        )
    write(
        "weights.json",
        {
            **header,
            "decimals": DECIMALS,
            "architecture": {"image": IMAGE, "patch": P, "dModel": D, "heads": H, "layers": LAYERS, "mlpHidden": HID, "tokens": N, "classes": CLASSES, "lnEps": LN_EPS, "gelu": "tanh"},
            "embed": {"w": params["embed.w"].tolist(), "b": params["embed.b"].tolist()},
            "cls": params["cls"].tolist(),
            "pos": params["pos"].tolist(),
            "layers": layers,
            "lnf": {"g": params["lnf.g"].tolist(), "b": params["lnf.b"].tolist()},
            "head": {"w": params["head.w"].tolist(), "b": params["head.b"].tolist()},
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
            "parameters": counts,
            "gradientCheckMaxRelativeError": float(f"{gradient_check_error:.3g}"),
            "training": {"epochs": EPOCHS, "shiftAugmentPixels": SHIFT_AUGMENT},
            "ablations": {
                "noShiftAugmentation": {"testAccuracy": round(plain_acc, 4), "positionByDistance": plain_stats},
                "noPositionEmbeddings": {"testAccuracy": round(nopos_acc, 4)},
            },
            "shuffle": {"meanAccuracy": round(mean_shuffled, 4), "runs": shuffled},
            "positionSimilarity": {
                "matrix": [[round(float(v), 4) for v in row] for row in sim],
                "trainedByDistance": stats,
                "initialByDistance": stats_initial,
            },
        },
    )
    write(
        "curve.json",
        {
            **header,
            "optimizer": "adam",
            "learningRate": LEARNING_RATE,
            "learningRateEnd": LEARNING_RATE_END,
            "warmupSteps": WARMUP,
            "schedule": "linear warm-up, cosine decay",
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
