import numpy as np


def _reference(X, WQ, WK, WV, WO, h):
    """Reference written with an explicit loop over the heads and column slices."""
    n, d_model = X.shape
    d_k = d_model // h
    Q, K, V = X @ WQ, X @ WK, X @ WV
    heads, all_weights = [], []
    for m in range(h):
        cols = slice(m * d_k, (m + 1) * d_k)
        s = Q[:, cols] @ K[:, cols].T / np.sqrt(d_k)
        e = np.exp(s - s.max(axis=1, keepdims=True))
        a = e / e.sum(axis=1, keepdims=True)
        all_weights.append(a)
        heads.append(a @ V[:, cols])
    return np.concatenate(heads, axis=1) @ WO, np.array(all_weights)


def _random_case(seed, n, d_model):
    rng = np.random.default_rng(seed)
    X = rng.normal(size=(n, d_model))
    W = [rng.normal(size=(d_model, d_model)) / np.sqrt(d_model) for _ in range(4)]
    return X, W


def test_shapes():
    """it: output ha forma (n, d_model) e weights ha forma (h, n, n)
    en: output has shape (n, d_model) and weights has shape (h, n, n)"""
    X, (WQ, WK, WV, WO) = _random_case(0, 5, 8)
    out, w = multi_head_attention(X, WQ, WK, WV, WO, 4)
    assert out.shape == (5, 8), (
        f"it: output atteso (5, 8), ottenuto {out.shape}\n"
        f"en: expected output shape (5, 8), got {out.shape}"
    )
    assert w.shape == (4, 5, 5), (
        f"it: weights atteso (4, 5, 5), ottenuto {w.shape}\n"
        f"en: expected weights shape (4, 5, 5), got {w.shape}"
    )


def test_rows_sum_to_one():
    """it: ogni riga di ogni matrice di pesi è una distribuzione di probabilità
    en: each row of each weight matrix is a probability distribution"""
    X, (WQ, WK, WV, WO) = _random_case(1, 6, 8)
    _, w = multi_head_attention(X, WQ, WK, WV, WO, 2)
    assert np.all(w >= 0), (
        "it: i pesi devono essere non negativi: hai applicato la softmax?\n"
        "en: weights must be non-negative: did you apply the softmax?"
    )
    assert np.allclose(w.sum(axis=-1), 1.0), (
        "it: ogni riga dei pesi deve sommare a 1 (softmax sull'ultimo asse)\n"
        "en: each row of the weights must sum to 1 (softmax over the last axis)"
    )


def test_hand_example():
    """it: l'esempio a carta e penna: 2 token, d_model = 4, h = 2, matrici identità
    en: the pen-and-paper example: 2 tokens, d_model = 4, h = 2, identity matrices"""
    X = np.array([[1.0, 0.0, 2.0, 0.0], [0.0, 1.0, 0.0, 2.0]])
    I = np.eye(4)
    out, w = multi_head_attention(X, I, I, I, I, 2)
    assert np.allclose(w[0, 0], [0.6698, 0.3302], atol=1e-3), (
        f"it: pesi della testa 1, token 1, attesi (0.670, 0.330), ottenuti {np.round(w[0, 0], 3)}\n"
        f"en: expected weights of head 1, token 1: (0.670, 0.330), got {np.round(w[0, 0], 3)}"
    )
    assert np.allclose(w[1, 0], [0.9442, 0.0558], atol=1e-3), (
        f"it: pesi della testa 2, token 1, attesi (0.944, 0.056), ottenuti {np.round(w[1, 0], 3)}\n"
        f"en: expected weights of head 2, token 1: (0.944, 0.056), got {np.round(w[1, 0], 3)}"
    )
    assert np.allclose(out[0], [0.6698, 0.3302, 1.8884, 0.1116], atol=1e-3), (
        f"it: output atteso (0.670, 0.330, 1.888, 0.112), ottenuto {np.round(out[0], 3)}\n"
        f"en: expected output (0.670, 0.330, 1.888, 0.112), got {np.round(out[0], 3)}"
    )


def test_matches_reference_with_random_weights():
    """it: stesso risultato di un ciclo esplicito sulle teste (le colonne giuste, nell'ordine giusto, con n diverso da d_model)
    en: same result as an explicit loop over the heads (the right columns, in the right order, with n different from d_model)"""
    for seed, n, d_model, h in [(2, 5, 8, 4), (3, 3, 12, 3), (4, 7, 6, 2), (5, 4, 8, 1)]:
        X, (WQ, WK, WV, WO) = _random_case(seed, n, d_model)
        out, w = multi_head_attention(X, WQ, WK, WV, WO, h)
        ref_out, ref_w = _reference(X, WQ, WK, WV, WO, h)
        assert np.allclose(w, ref_w, atol=1e-8), (
            f"it: pesi diversi dal riferimento per n={n}, d_model={d_model}, h={h}: controlla reshape e transpose\n"
            f"en: weights differ from the reference for n={n}, d_model={d_model}, h={h}: check reshape and transpose"
        )
        assert np.allclose(out, ref_out, atol=1e-8), (
            f"it: output diverso dal riferimento per n={n}, d_model={d_model}, h={h}: hai concatenato le teste e moltiplicato per WO?\n"
            f"en: output differs from the reference for n={n}, d_model={d_model}, h={h}: did you concatenate the heads and multiply by WO?"
        )


def test_scaling_uses_head_dimension():
    """it: i punteggi di ogni testa sono divisi per sqrt(d_k), con d_k = d_model / h
    en: the scores of each head are divided by sqrt(d_k), with d_k = d_model / h"""
    I = np.eye(8)
    X = np.zeros((2, 8))
    X[0, 0] = 2.0  # il token 1 ha query e key (2, 0, ...), il token 2 è tutto zero / token 1 has query and key (2, 0, ...), token 2 is all zeros
    _, w = multi_head_attention(X, I, I, I, I, 4)  # d_k = 2: la testa 1 usa le colonne 0 e 1 / head 1 uses columns 0 and 1
    expected = 1.0 / (1.0 + np.exp(-4.0 / np.sqrt(2)))  # punteggi (4, 0) / sqrt(2) = (2.83, 0)
    assert np.isclose(w[0, 0, 0], expected, atol=1e-6), (
        f"it: con d_k = 2 i punteggi (4, 0) diventano (2.83, 0): peso atteso {expected:.4f}, ottenuto {w[0, 0, 0]:.4f}\n"
        f"en: with d_k = 2 the scores (4, 0) become (2.83, 0): expected weight {expected:.4f}, got {w[0, 0, 0]:.4f}"
    )


def test_inputs_are_not_modified():
    """it: la funzione non modifica gli array che riceve
    en: the function does not modify the arrays it receives"""
    X, (WQ, WK, WV, WO) = _random_case(6, 5, 8)
    copies = [a.copy() for a in (X, WQ, WK, WV, WO)]
    multi_head_attention(X, WQ, WK, WV, WO, 4)
    for name, a, b in zip(["X", "WQ", "WK", "WV", "WO"], (X, WQ, WK, WV, WO), copies):
        assert np.array_equal(a, b), (
            f"it: {name} è stato modificato dalla funzione\n"
            f"en: {name} was modified by the function"
        )


def test_h_must_divide_d_model():
    """it: se h non divide d_model la funzione solleva ValueError
    en: if h does not divide d_model the function raises ValueError"""
    X, (WQ, WK, WV, WO) = _random_case(7, 4, 8)
    raised = False
    try:
        multi_head_attention(X, WQ, WK, WV, WO, 3)
    except ValueError:
        raised = True
    assert raised, (
        "it: con d_model = 8 e h = 3 serve un ValueError\n"
        "en: with d_model = 8 and h = 3 a ValueError is required"
    )
