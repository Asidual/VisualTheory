import numpy as np


def test_shapes():
    """it: output ha forma (n, d_v) e weights ha forma (n, m)
    en: output has shape (n, d_v) and weights has shape (n, m)"""
    rng = np.random.default_rng(0)
    Q, K, V = rng.normal(size=(4, 3)), rng.normal(size=(6, 3)), rng.normal(size=(6, 5))
    out, w = attention(Q, K, V)
    assert out.shape == (4, 5), (
        f"it: output atteso (4, 5), ottenuto {out.shape}\n"
        f"en: expected output shape (4, 5), got {out.shape}"
    )
    assert w.shape == (4, 6), (
        f"it: weights atteso (4, 6), ottenuto {w.shape}\n"
        f"en: expected weights shape (4, 6), got {w.shape}"
    )


def test_rows_sum_to_one():
    """it: ogni riga dei pesi è una distribuzione di probabilità (positiva, somma 1)
    en: each row of the weights is a probability distribution (positive, sums to 1)"""
    rng = np.random.default_rng(1)
    Q, K, V = rng.normal(size=(5, 4)), rng.normal(size=(5, 4)), rng.normal(size=(5, 2))
    _, w = attention(Q, K, V)
    assert np.all(w >= 0), (
        "it: i pesi devono essere non negativi: hai applicato la softmax?\n"
        "en: weights must be non-negative: did you apply the softmax?"
    )
    assert np.allclose(w.sum(axis=1), 1.0), (
        f"it: le righe devono sommare a 1, ottenuto {np.round(w.sum(axis=1), 3)}\n"
        f"en: each row must sum to 1, got {np.round(w.sum(axis=1), 3)}"
    )


def test_hand_example():
    """it: tre token con d = 2 (esempio svolto a mano nella lezione)
    en: three tokens with d = 2 (the worked example from the lesson)"""
    X = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
    V = np.array([[1.0, 0.0], [0.0, 2.0], [2.0, 2.0]])
    out, w = attention(X, X, V)
    assert np.allclose(w[0], [0.4011, 0.1978, 0.4011], atol=1e-3), (
        f"it: pesi del primo token attesi (0.401, 0.198, 0.401), ottenuti {np.round(w[0], 3)}\n"
        f"en: expected weights of the first token (0.401, 0.198, 0.401), got {np.round(w[0], 3)}"
    )
    assert np.allclose(out[0], [1.2033, 1.1978], atol=1e-3), (
        f"it: output del primo token atteso (1.203, 1.198), ottenuto {np.round(out[0], 3)}\n"
        f"en: expected output of the first token (1.203, 1.198), got {np.round(out[0], 3)}"
    )


def test_scaling_by_sqrt_dk():
    """it: i punteggi sono divisi per sqrt(d_k), non per d_k e non lasciati interi
    en: scores are divided by sqrt(d_k), not by d_k and not left as they are"""
    Q = np.array([[2.0, 0.0, 0.0, 0.0]])
    K = np.array([[2.0, 0.0, 0.0, 0.0], [0.0, 0.0, 0.0, 0.0]])
    V = np.eye(2)
    _, w = attention(Q, K, V)
    expected = 1.0 / (1.0 + np.exp(-2.0))  # scores (4, 0) / sqrt(4) = (2, 0)
    assert np.isclose(w[0, 0], expected, atol=1e-6), (
        f"it: con d_k = 4 i punteggi (4, 0) diventano (2, 0): peso atteso {expected:.4f}, ottenuto {w[0, 0]:.4f}\n"
        f"en: with d_k = 4 the scores (4, 0) become (2, 0): expected weight {expected:.4f}, got {w[0, 0]:.4f}"
    )


def test_numerically_stable():
    """it: con punteggi enormi non compaiono inf o nan (sottrai il massimo prima di exp)
    en: huge scores must not give inf or nan (subtract the maximum before exp)"""
    Q = np.array([[1000.0, 0.0]])
    K = np.array([[1000.0, 0.0], [0.0, 1000.0]])
    V = np.array([[1.0, 0.0], [0.0, 1.0]])
    out, w = attention(Q, K, V)
    assert np.all(np.isfinite(w)) and np.all(np.isfinite(out)), (
        "it: trovati inf o nan: sottrai il massimo di ogni riga prima di np.exp\n"
        "en: found inf or nan: subtract each row's maximum before np.exp"
    )
    assert np.allclose(w[0], [1.0, 0.0]), (
        f"it: pesi attesi (1, 0), ottenuti {w[0]}\n"
        f"en: expected weights (1, 0), got {w[0]}"
    )
