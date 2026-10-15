"""Exports the 600 MNIST test digits that the `latent-spaces` lab (lesson 6.3) projects with PCA and t-SNE.

Why a file of its own: `public/data/vae/digits.json` holds the labels of the first 600 test digits but the pixels of only
100 of them (10 per class, for the VAE lab's pickers), and PCA / t-SNE need the pixels of every point. This script writes
the pixels of the SAME first 600 test digits (the labels are identical, a unit test checks it).

No training, nothing random: the output is a pure function of MNIST. MNIST comes from the cache of
scripts/precompute/mnist-live.py (a folder in the system temp directory, never inside the repository):

    .venv/Scripts/python -I scripts/precompute/latent-spaces.py

Writes `public/data/latent-spaces/digits.json` (EXCEPTION to the easy/medium/hard.json pattern: the lab does not
show a training run per scenario; every scenario that uses digits reads this one file):

  labels   the 600 labels (0-9)
  pixels   base64 of 600 x 392 bytes: each digit is 784 pixels quantized to 16 grey levels (0-15), two pixels per byte,
           the first pixel in the high nibble. Quantizing keeps the file under 500 KB; 16 levels are plenty for distances.
"""
import base64
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE.parents[1] / "public" / "data" / "latent-spaces"
VAE_DIGITS = HERE.parents[1] / "public" / "data" / "vae" / "digits.json"

LAB_ID = "latent-spaces"
VERSION = 1
N_POINTS = 600
LEVELS = 16
MAX_BYTES = 500 * 1024


def load_mnist():
    path = HERE / "mnist-live.py"
    spec = importlib.util.spec_from_file_location("mnist_live", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    print(f"MNIST cache folder (not committed): {module.CACHE_DIR}")
    return module.load_mnist()


def main() -> int:
    out_path = OUT_DIR / "digits.json"
    try:
        _, _, test_u8, test_labels = load_mnist()
    except OSError as error:  # no network and nothing cached
        if out_path.exists():
            print(f"MNIST is not available ({error}): keeping the committed file {out_path}")
            return 0
        raise
    labels = [int(v) for v in test_labels[:N_POINTS]]
    images = test_u8[:N_POINTS].reshape(N_POINTS, 784).astype(np.float64)
    levels = np.rint(images / 255.0 * (LEVELS - 1)).astype(np.uint8)  # 0..15
    packed = (levels[:, 0::2] << 4) | levels[:, 1::2]  # (600, 392)
    payload = {
        "lab": LAB_ID,
        "version": VERSION,
        "count": N_POINTS,
        "dim": 784,
        "levels": LEVELS,
        "labels": labels,
        "pixels": base64.b64encode(np.ascontiguousarray(packed, dtype=np.uint8).tobytes()).decode("ascii"),
    }
    text = json.dumps(payload, separators=(",", ":"))
    if len(text.encode("utf-8")) > MAX_BYTES:
        raise RuntimeError(f"digits.json is {len(text)} bytes, over the {MAX_BYTES} limit")
    if VAE_DIGITS.exists():
        vae_labels = json.loads(VAE_DIGITS.read_text(encoding="utf-8"))["labels"]
        if vae_labels != labels:
            raise RuntimeError("the labels differ from public/data/vae/digits.json: MNIST changed?")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path.write_text(text + "\n", encoding="utf-8")
    print(f"wrote {out_path} ({len(text) / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
