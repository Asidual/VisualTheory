import numpy as np


def _reference(X, Wq, Wk, Wv):
    """Slow reference: for every token i, softmax over the tokens j <= i only."""
    Q, K, V = X @ Wq, X @ Wk, X @ Wv
    n, d_k = Q.shape[0], Q.shape[1]
    A = np.zeros((n, n))
    O = np.zeros((n, V.shape[1]))
    for i in range(n):
        scores = np.array([Q[i] @ K[j] / np.sqrt(d_k) for j in range(i + 1)])
        w = np.exp(scores - scores.max())
        w = w / w.sum()
        A[i, : i + 1] = w
        O[i] = sum(w[j] * V[j] for j in range(i + 1))
    return O, A


def _inputs(n=5, d=6, d_k=4, d_v=3, seed=3):
    rng = np.random.default_rng(seed)
    return (
        2.0 * rng.normal(size=(n, d)),
        rng.normal(size=(d, d_k)),
        rng.normal(size=(d, d_k)),
        rng.normal(size=(d, d_v)),
    )


def test_shapes_and_rows_sum_to_one():
    """it: O ha forma (n, d_v), A ha forma (n, n) e ogni riga di A somma a 1 (la maschera va prima della softmax)
    en: O has shape (n, d_v), A has shape (n, n) and every row of A sums to 1 (the mask goes before the softmax)"""
    X, Wq, Wk, Wv = _inputs()
    O, A = causal_attention(X, Wq, Wk, Wv)
    assert O.shape == (5, 3) and A.shape == (5, 5), (
        f"it: forme attese (5, 3) e (5, 5), ottenute {O.shape} e {A.shape}\n"
        f"en: expected shapes (5, 3) and (5, 5), got {O.shape} and {A.shape}"
    )
    assert np.allclose(A.sum(axis=1), 1.0), (
        f"it: le righe di A devono sommare a 1, invece sommano a {np.round(A.sum(axis=1), 3)}\n"
        f"en: the rows of A must sum to 1, but they sum to {np.round(A.sum(axis=1), 3)}"
    )


def test_future_has_weight_exactly_zero():
    """it: sopra la diagonale i pesi valgono esattamente 0 (non 'quasi 0', e non un punteggio 0)
    en: above the diagonal the weights are exactly 0 (not 'almost 0', and not a score of 0)"""
    X, Wq, Wk, Wv = _inputs()
    _, A = causal_attention(X, Wq, Wk, Wv)
    upper = A[np.triu_indices(5, k=1)]
    assert np.all(upper == 0.0), (
        f"it: i pesi con j > i devono essere 0, il massimo trovato è {upper.max():.4f}\n"
        f"en: the weights with j > i must be 0, the largest one found is {upper.max():.4f}"
    )


def test_first_token_looks_only_at_itself():
    """it: il primo token può guardare solo sé stesso: A[0, 0] = 1 e il suo output è il suo value
    en: the first token can look only at itself: A[0, 0] = 1 and its output is its own value"""
    X, Wq, Wk, Wv = _inputs()
    O, A = causal_attention(X, Wq, Wk, Wv)
    assert np.isclose(A[0, 0], 1.0), (
        f"it: atteso A[0, 0] = 1, ottenuto {A[0, 0]:.4f}\n"
        f"en: expected A[0, 0] = 1, got {A[0, 0]:.4f}"
    )
    assert np.allclose(O[0], (X @ Wv)[0]), (
        "it: l'output del primo token deve essere il suo value\n"
        "en: the output of the first token must be its own value"
    )


def test_matches_the_reference():
    """it: pesi e output coincidono con il calcolo token per token (softmax solo sui j <= i, con la divisione per sqrt(d_k))
    en: weights and outputs match the token-by-token computation (softmax over j <= i only, with the division by sqrt(d_k))"""
    X, Wq, Wk, Wv = _inputs()
    O, A = causal_attention(X, Wq, Wk, Wv)
    O_ref, A_ref = _reference(X, Wq, Wk, Wv)
    assert np.allclose(A, A_ref, atol=1e-9), (
        f"it: i pesi A non coincidono con il riferimento (differenza massima {np.abs(A - A_ref).max():.4f}); controlla la divisione per sqrt(d_k)\n"
        f"en: the weights A differ from the reference (largest difference {np.abs(A - A_ref).max():.4f}); check the division by sqrt(d_k)"
    )
    assert np.allclose(O, O_ref, atol=1e-9), (
        "it: gli output O non coincidono con il riferimento: O = A @ V\n"
        "en: the outputs O differ from the reference: O = A @ V"
    )


def test_changing_the_last_token_leaves_the_past_untouched():
    """it: cambiare l'ultimo token non cambia gli output dei token precedenti (proprietà del prefisso)
    en: changing the last token does not change the outputs of the earlier tokens (prefix property)"""
    X, Wq, Wk, Wv = _inputs()
    O1, _ = causal_attention(X, Wq, Wk, Wv)
    X2 = X.copy()
    X2[-1] = X2[-1] + 7.0
    O2, _ = causal_attention(X2, Wq, Wk, Wv)
    assert np.allclose(O1[:-1], O2[:-1], atol=1e-12), (
        f"it: gli output dei primi 4 token sono cambiati (differenza massima {np.abs(O1[:-1] - O2[:-1]).max():.2e})\n"
        f"en: the outputs of the first 4 tokens changed (largest difference {np.abs(O1[:-1] - O2[:-1]).max():.2e})"
    )
    assert not np.allclose(O1[-1], O2[-1]), (
        "it: l'output dell'ultimo token dovrebbe cambiare\n"
        "en: the output of the last token should change"
    )


def test_changing_the_first_token_changes_the_rest():
    """it: cambiare il primo token cambia gli output di tutti i token successivi
    en: changing the first token changes the outputs of all the later tokens"""
    X, Wq, Wk, Wv = _inputs()
    O1, _ = causal_attention(X, Wq, Wk, Wv)
    X2 = X.copy()
    X2[0] = X2[0] + 3.0
    O2, _ = causal_attention(X2, Wq, Wk, Wv)
    changed = [not np.allclose(O1[i], O2[i]) for i in range(5)]
    assert all(changed), (
        f"it: tutti i token devono cambiare, invece cambiano {changed}\n"
        f"en: every token must change, but the changes are {changed}"
    )


def test_inputs_are_not_modified():
    """it: la funzione non modifica gli array che riceve
    en: the function does not modify the arrays it receives"""
    X, Wq, Wk, Wv = _inputs()
    copies = [X.copy(), Wq.copy(), Wk.copy(), Wv.copy()]
    causal_attention(X, Wq, Wk, Wv)
    for original, copy in zip((X, Wq, Wk, Wv), copies):
        assert np.array_equal(original, copy), (
            "it: uno degli ingressi è stato modificato sul posto: lavora su copie\n"
            "en: one of the inputs was modified in place: work on copies"
        )
