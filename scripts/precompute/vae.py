"""Trains the three small variational autoencoders of the `vae` lab (lesson 8.1) and exports what the browser needs.

Model (a fully connected VAE with a 2-dimensional latent space, so that the latent plane can be drawn):

    encoder  784 -> 256 (ReLU) -> (mu, log sigma^2), 2 + 2 values
    z = mu + sigma * eps,  eps ~ N(0, I)                      (reparameterization trick)
    decoder  2 -> 256 (ReLU) -> 784 logits -> sigmoid          (Bernoulli likelihood, pixels in [0, 1])
    loss     sum over pixels of the binary cross-entropy  +  beta * KL( N(mu, sigma^2) || N(0, I) )

The same network is trained three times, with three values of beta (see MODELS): a tiny beta (almost a plain
autoencoder: sharp images, but the latent space has holes), beta = 1 (the standard VAE, i.e. the negative ELBO) and a
large beta (blurry images, the classes overlap, the posterior is pushed towards the prior).

NumPy only, fixed seed, vectorised, Adam with a cosine learning-rate schedule. MNIST comes from the cache of
scripts/precompute/mnist-live.py (a folder in the system temp directory, never inside the repository):

    .venv/Scripts/python -I scripts/precompute/vae.py

Writes `public/data/vae/` (EXCEPTION to the easy/medium/hard.json pattern: one file per MODEL, not per scenario, plus
the digits they share; every scenario of the lab uses these four files):

  digits.json          labels of the first N_POINTS test digits, the pixels of PER_CLASS examples per class (uint8,
                       base64) and the mean image of each class over the whole test set.
  model-<name>.json    one per beta: the DECODER (the browser never needs the encoder), the encoder outputs
                       (mu, sigma) for the N_POINTS test digits, the training curves (reconstruction and KL per epoch),
                       the test-set totals and a few decodings computed in Python (`references`) that the TypeScript
                       decoder must reproduce (tested in src/labs/vae/model.test.ts).

Decoder size (200 000 weights) would be ~2 MB as JSON text, so the big weight matrix (256 x 784) is quantized to int8
with one scale per tensor and stored as base64 (about 270 KB); the small tensors (2 x 256, 256 biases, 784 biases) are
rounded to 4 decimals. EVERYTHING that is exported (references, per-digit losses, test totals) is computed in float64
from these deployed (quantized and rounded) values, so the browser reproduces it to ~1e-9.
"""
import base64
import importlib.util
import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE.parents[1] / "public" / "data" / "vae"

LAB_ID = "vae"
VERSION = 1
SEED = 8101
HIDDEN = 256
LATENT = 2
BATCH = 128
EPOCHS = 12
LEARNING_RATE = 1e-3  # peak of a cosine schedule that ends at LEARNING_RATE_END
LEARNING_RATE_END = 1e-4
LOGVAR_MIN, LOGVAR_MAX = -14.0, 6.0

# (name, beta). Chosen by trying 0.005 ... 25 (12 epochs each, see the report of the lesson):
#   0.005  almost a plain autoencoder: sharp, but the encoder stretches the latent space (the digits spread over a
#          region ~10 times wider than the prior) and the decoder returns garbage in the gaps between clusters;
#   1      the textbook VAE (the negative ELBO): a smooth, compact latent space;
#   12     strong pull towards the prior: blurry images, classes that overlap, a KL of about 1.8 nats (at 25 the KL
#          falls to 0.19 nat, one latent dimension is unused and the images are almost all the same blur:
#          posterior collapse).
MODELS = (("low", 0.005), ("standard", 1.0), ("high", 12.0))

N_POINTS = 600  # first test digits whose encoder output is exported (the scatter plot)
PER_CLASS = 10  # example digits per class whose pixels are exported (the lab's digit pickers)
WEIGHT_DECIMALS = 4
POSTERIOR_SIGNIFICANT = 5
REFERENCE_DECIMALS = 6
MAX_BYTES = 500 * 1024


# ---------------------------------------------------------------------------------------------------
# MNIST (download helper shared with mnist-live.py: same cache folder, outside the repository)
# ---------------------------------------------------------------------------------------------------
def load_mnist():
    path = HERE / "mnist-live.py"
    spec = importlib.util.spec_from_file_location("mnist_live", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    print(f"MNIST cache folder (not committed): {module.CACHE_DIR}")
    return module.load_mnist()


# ---------------------------------------------------------------------------------------------------
# Model
# ---------------------------------------------------------------------------------------------------
def init_params(rng: np.random.Generator) -> dict:
    def he(fan_in, shape):
        return rng.normal(0.0, np.sqrt(2.0 / fan_in), shape)

    return {
        "we": he(784, (784, HIDDEN)),
        "be": np.zeros(HIDDEN),
        "wm": rng.normal(0.0, 0.05, (HIDDEN, LATENT)),
        "bm": np.zeros(LATENT),
        "wv": rng.normal(0.0, 0.05, (HIDDEN, LATENT)),
        "bv": np.zeros(LATENT),
        "v1": he(LATENT, (LATENT, HIDDEN)),
        "c1": np.zeros(HIDDEN),
        "v2": he(HIDDEN, (HIDDEN, 784)),
        "c2": np.zeros(784),
    }


def sigmoid(a):
    e = np.exp(-np.abs(a))  # never overflows
    return np.where(a >= 0, 1.0 / (1.0 + e), e / (1.0 + e))


def bce_with_logits(x, logits):
    """Per-sample sum over pixels of -log Bernoulli(x | sigmoid(logits)); stable for any logit."""
    return (np.logaddexp(0.0, logits) - x * logits).sum(axis=1)


def kl_standard_normal(mu, logvar):
    """Per-sample KL( N(mu, sigma^2) || N(0, I) ) = 1/2 sum (mu^2 + sigma^2 - 1 - ln sigma^2)."""
    return 0.5 * (mu * mu + np.exp(logvar) - 1.0 - logvar).sum(axis=1)


def encode(params, x):
    hpre = x @ params["we"] + params["be"]
    h = np.maximum(hpre, 0)
    mu = h @ params["wm"] + params["bm"]
    lvraw = h @ params["wv"] + params["bv"]
    lv = np.clip(lvraw, LOGVAR_MIN, LOGVAR_MAX)
    return hpre, h, mu, lvraw, lv


def decode_logits(params, z):
    return np.maximum(z @ params["v1"] + params["c1"], 0) @ params["v2"] + params["c2"]


def train_step(params, x, eps, beta):
    """One forward + backward pass. Returns the gradients and the per-sample reconstruction and KL."""
    b = len(x)
    hpre, h, mu, lvraw, lv = encode(params, x)
    sigma = np.exp(0.5 * lv)
    z = mu + sigma * eps
    apre = z @ params["v1"] + params["c1"]
    g = np.maximum(apre, 0)
    logits = g @ params["v2"] + params["c2"]
    recon = bce_with_logits(x, logits)
    kl = kl_standard_normal(mu, lv)

    dlogits = (sigmoid(logits) - x) / b
    grads = {"v2": g.T @ dlogits, "c2": dlogits.sum(axis=0)}
    da = (dlogits @ params["v2"].T) * (apre > 0)
    grads["v1"] = z.T @ da
    grads["c1"] = da.sum(axis=0)
    dz = da @ params["v1"].T
    dmu = dz + beta * mu / b
    dlv = (dz * eps * 0.5 * sigma + beta * 0.5 * (np.exp(lv) - 1.0) / b) * ((lvraw > LOGVAR_MIN) & (lvraw < LOGVAR_MAX))
    grads["wm"] = h.T @ dmu
    grads["bm"] = dmu.sum(axis=0)
    grads["wv"] = h.T @ dlv
    grads["bv"] = dlv.sum(axis=0)
    dh = (dmu @ params["wm"].T + dlv @ params["wv"].T) * (hpre > 0)
    grads["we"] = x.T @ dh
    grads["be"] = dh.sum(axis=0)
    return grads, recon, kl


def evaluate(params, x, seed):
    """Mean reconstruction and KL (nats per image) of float32 params on x, with a fixed noise seed."""
    rng = np.random.default_rng(seed)
    recon_sum = kl_sum = 0.0
    for start in range(0, len(x), 1000):
        xb = x[start : start + 1000]
        _, _, mu, _, lv = encode(params, xb)
        eps = rng.standard_normal(mu.shape).astype(np.float32)
        z = mu + np.exp(0.5 * lv) * eps
        recon_sum += float(bce_with_logits(xb, decode_logits(params, z)).sum())
        kl_sum += float(kl_standard_normal(mu, lv).sum())
    return recon_sum / len(x), kl_sum / len(x)


def train(x_train, x_test, beta, seed, epochs):
    rng = np.random.default_rng(seed)
    params = {k: v.astype(np.float32) for k, v in init_params(rng).items()}
    m = {k: np.zeros_like(v) for k, v in params.items()}
    s = {k: np.zeros_like(v) for k, v in params.items()}
    beta1, beta2, eps_adam = 0.9, 0.999, 1e-8
    n = len(x_train)
    steps_per_epoch = -(-n // BATCH)
    total = epochs * steps_per_epoch
    step = 0
    curve = []
    for epoch in range(1, epochs + 1):
        started = time.time()
        order = rng.permutation(n)
        recon_sum = kl_sum = 0.0
        for start in range(0, n, BATCH):
            xb = x_train[order[start : start + BATCH]]
            eps = rng.standard_normal((len(xb), LATENT)).astype(np.float32)
            grads, recon, kl = train_step(params, xb, eps, beta)
            recon_sum += float(recon.sum())
            kl_sum += float(kl.sum())
            step += 1
            lr = LEARNING_RATE_END + 0.5 * (LEARNING_RATE - LEARNING_RATE_END) * (1 + np.cos(np.pi * (step - 1) / total))
            for k in params:
                g = grads[k].astype(np.float32)
                m[k] = beta1 * m[k] + (1 - beta1) * g
                s[k] = beta2 * s[k] + (1 - beta2) * g * g
                params[k] -= (lr * (m[k] / (1 - beta1**step)) / (np.sqrt(s[k] / (1 - beta2**step)) + eps_adam)).astype(np.float32)
        test_recon, test_kl = evaluate(params, x_test, seed + 1)
        curve.append(
            {"epoch": epoch, "trainRecon": recon_sum / n, "trainKl": kl_sum / n, "testRecon": test_recon, "testKl": test_kl}
        )
        print(
            f"  epoch {epoch:2d}  train recon {recon_sum / n:7.2f} kl {kl_sum / n:7.2f}  "
            f"test recon {test_recon:7.2f} kl {test_kl:7.2f}  ({time.time() - started:.0f} s)"
        )
    return params, curve


# ---------------------------------------------------------------------------------------------------
# Deployed (quantized) decoder, evaluated in float64
# ---------------------------------------------------------------------------------------------------
def significant(values, digits):
    return [float(f"{v:.{digits}g}") for v in np.asarray(values, dtype=np.float64).reshape(-1)]


def deploy_decoder(params):
    """Rounds the small tensors to WEIGHT_DECIMALS and quantizes v2 to int8 (symmetric, one scale for the tensor)."""
    v2 = params["v2"].astype(np.float64)
    scale = float(f"{np.abs(v2).max() / 127.0:.6g}")
    q = np.clip(np.round(v2 / scale), -127, 127).astype(np.int8)
    return {
        "v1": np.round(params["v1"].astype(np.float64), WEIGHT_DECIMALS),
        "c1": np.round(params["c1"].astype(np.float64), WEIGHT_DECIMALS),
        "q2": q,
        "scale2": scale,
        "c2": np.round(params["c2"].astype(np.float64), WEIGHT_DECIMALS),
    }


def deployed_logits(d, z):
    """Decoder logits in float64 from the deployed tensors; z has shape (B, 2)."""
    w2 = d["q2"].astype(np.float64) * d["scale2"]
    return np.maximum(z @ d["v1"] + d["c1"], 0) @ w2 + d["c2"]


def b64(array, dtype):
    return base64.b64encode(np.ascontiguousarray(array, dtype=dtype).tobytes()).decode("ascii")


# ---------------------------------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------------------------------
def pick_selected(labels):
    """PER_CLASS example indices (into the first N_POINTS digits) of each class, class by class."""
    selected = []
    for c in range(10):
        found = [int(i) for i in np.flatnonzero(labels == c)[:PER_CLASS]]
        if len(found) < PER_CLASS:
            raise RuntimeError(f"class {c}: only {len(found)} examples among the first {N_POINTS} test digits")
        selected.extend(found)
    return selected


def write(name, payload):
    path = OUT_DIR / name
    path.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
    size = path.stat().st_size
    print(f"wrote public/data/vae/{name} ({size / 1024:.1f} KB)")
    if size > MAX_BYTES:
        raise RuntimeError(f"{name} is over the 500 KB budget")


def view_radius(mu):
    """Half-width of the square shown in the lab: covers 98% of the encoded digits, in steps of 0.5, at least 2.5."""
    radius = float(np.quantile(np.abs(mu), 0.98)) * 1.1
    return max(2.5, float(np.ceil(radius * 2) / 2))


def export_model(name, beta, params, curve, test_u8, labels_all, x_test64, selected, started):
    d = deploy_decoder(params)
    x_points = test_u8[:N_POINTS].reshape(N_POINTS, 784).astype(np.float32) / 255.0
    _, _, mu32, _, lv32 = encode(params, x_points)
    mu = np.array([float(f"{v:.{POSTERIOR_SIGNIFICANT}g}") for v in mu32.reshape(-1)]).reshape(-1, LATENT)
    sigma = np.array([float(f"{v:.{POSTERIOR_SIGNIFICANT}g}") for v in np.exp(0.5 * lv32).reshape(-1)]).reshape(-1, LATENT)
    logvar = 2.0 * np.log(sigma)

    # Totals on the whole test set with the deployed decoder: the encoder is the float32 one, the noise is seeded.
    rng = np.random.default_rng(SEED + 7)
    recon_sum = recon_mu_sum = kl_sum = recon_mu_float32 = 0.0
    for start in range(0, len(x_test64), 1000):
        xb = x_test64[start : start + 1000]
        _, _, m32, _, l32 = encode(params, xb.astype(np.float32))
        m64, l64 = m32.astype(np.float64), l32.astype(np.float64)
        eps = rng.standard_normal(m64.shape)
        recon_sum += float(bce_with_logits(xb, deployed_logits(d, m64 + np.exp(0.5 * l64) * eps)).sum())
        recon_mu_sum += float(bce_with_logits(xb, deployed_logits(d, m64)).sum())
        recon_mu_float32 += float(bce_with_logits(xb.astype(np.float32), decode_logits(params, m32)).sum())
        kl_sum += float(kl_standard_normal(m64, l64).sum())
    n_test = len(x_test64)
    totals = {"recon": recon_sum / n_test, "reconAtMean": recon_mu_sum / n_test, "kl": kl_sum / n_test}
    totals["negElbo"] = totals["recon"] + totals["kl"]
    totals["objective"] = totals["recon"] + beta * totals["kl"]

    # Per-digit numbers for the digits the lab can select, from the exported (rounded) mu and sigma.
    x_sel = x_test64[selected]
    kl_all = kl_standard_normal(mu, logvar)
    recon_at_mean = bce_with_logits(x_sel, deployed_logits(d, mu[selected]))

    radius = view_radius(mu)
    ref_z = [[0.0, 0.0], [1.25, -0.75], [-2.0, 1.5], [round(0.6 * radius, 2), round(-0.4 * radius, 2)], [radius, -radius]]
    ref_logits = deployed_logits(d, np.array(ref_z))
    references = [
        {"z": z, "pixels": [round(float(v), REFERENCE_DECIMALS) for v in sigmoid(row)]} for z, row in zip(ref_z, ref_logits)
    ]

    last = curve[-1]
    write(
        f"model-{name}.json",
        {
            "lab": LAB_ID,
            "version": VERSION,
            "seed": SEED,
            "name": name,
            "beta": beta,
            "hidden": HIDDEN,
            "epochs": EPOCHS,
            "viewRadius": radius,
            "quantization": {
                "scheme": "int8, symmetric, one scale for the whole tensor; the other tensors are rounded to 4 decimals",
                "w2Rows": HIDDEN,
                "w2Cols": 784,
            },
            "decoder": {
                "w1": [float(v) for v in d["v1"].reshape(-1)],
                "b1": [float(v) for v in d["c1"]],
                "w2": {"scale": d["scale2"], "int8": b64(d["q2"], np.int8)},
                "b2": [float(v) for v in d["c2"]],
            },
            "posterior": {
                "count": N_POINTS,
                "mu": [[float(v) for v in row] for row in mu],
                "sigma": [[float(v) for v in row] for row in sigma],
                "kl": [round(float(v), 5) for v in kl_all],
                "reconAtMean": [round(float(v), 5) for v in recon_at_mean],
            },
            "curves": [{k: (v if k == "epoch" else round(v, 4)) for k, v in row.items()} for row in curve],
            "test": {k: round(v, 4) for k, v in totals.items()},
            "references": references,
        },
    )
    print(f"  quantization cost at z = mu: float32 {recon_mu_float32 / n_test:.3f} -> deployed {totals['reconAtMean']:.3f} nats")
    print(
        f"  {name} (beta {beta}): test recon {totals['recon']:.2f}, KL {totals['kl']:.2f}, -ELBO {totals['negElbo']:.2f}, "
        f"view radius {radius}, float32 final epoch recon {last['testRecon']:.2f} / KL {last['testKl']:.2f}, "
        f"{time.time() - started:.0f} s"
    )
    return {"name": name, "beta": beta, "mu": mu, "sigma": sigma, "test": totals, "radius": radius}


def main() -> int:
    try:
        train_u8, _, test_u8, test_labels = load_mnist()
    except OSError as error:  # no network and nothing cached
        wanted = [OUT_DIR / "digits.json"] + [OUT_DIR / f"model-{name}.json" for name, _ in MODELS]
        if all(path.exists() for path in wanted):
            print(f"MNIST is not available ({error}): keeping the committed files in {OUT_DIR}")
            return 0
        raise
    labels_all = test_labels.astype(np.int64)
    x_train = train_u8.reshape(len(train_u8), 784).astype(np.float32) / 255.0
    x_test = test_u8.reshape(len(test_u8), 784).astype(np.float32) / 255.0
    x_test64 = test_u8.reshape(len(test_u8), 784).astype(np.float64) / 255.0

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    labels = labels_all[:N_POINTS]
    selected = pick_selected(labels)
    class_means = np.stack([x_test64[labels_all == c].mean(axis=0) for c in range(10)])
    write(
        "digits.json",
        {
            "lab": LAB_ID,
            "version": VERSION,
            "seed": SEED,
            "count": N_POINTS,
            "perClass": PER_CLASS,
            "labels": [int(v) for v in labels],
            "selected": selected,
            "pixels": b64(test_u8[:N_POINTS].reshape(N_POINTS, 784)[selected], np.uint8),
            "classMeans": b64(np.round(class_means * 255.0), np.uint8),
            "nTrain": len(train_u8),
            "nTest": len(test_u8),
        },
    )

    results = []
    total_started = time.time()
    for index, (name, beta) in enumerate(MODELS):
        print(f"model {name}: beta = {beta}")
        started = time.time()
        params, curve = train(x_train, x_test, beta, SEED + 100 * (index + 1), EPOCHS)
        results.append(export_model(name, beta, params, curve, test_u8, labels_all, x_test64, selected, started))
    print(f"training and export took {time.time() - total_started:.0f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
