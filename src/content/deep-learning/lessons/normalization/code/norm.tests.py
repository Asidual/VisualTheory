import numpy as np


def test_batchnorm_hand_example():
    """it: BatchNorm (asse 0) di [2, 4, 6, 8] dà circa -1.342, -0.447, 0.447, 1.342
    en: BatchNorm (axis 0) of [2, 4, 6, 8] gives about -1.342, -0.447, 0.447, 1.342"""
    x = np.array([[2.0], [4.0], [6.0], [8.0]])
    y = normalize(x, 0)
    assert np.allclose(y.ravel(), [-1.342, -0.447, 0.447, 1.342], atol=1e-3), (
        f"it: atteso circa [-1.342, -0.447, 0.447, 1.342], ottenuto {np.round(y.ravel(), 3)}\n"
        f"en: expected about [-1.342, -0.447, 0.447, 1.342], got {np.round(y.ravel(), 3)}"
    )


def test_axis_changes_the_group():
    """it: sulla stessa matrice l'asse 0 normalizza le colonne e l'asse 1 le righe
    en: on the same matrix axis 0 normalizes the columns and axis 1 the rows"""
    x = np.array([[1.0, 10.0], [3.0, 20.0], [5.0, 30.0]])
    by_column = normalize(x, 0)
    by_row = normalize(x, 1)
    assert np.allclose(by_column[:, 0], [-1.225, 0.0, 1.225], atol=1e-3), (
        f"it: la prima colonna con asse 0 dovrebbe essere [-1.225, 0, 1.225], ottenuto {np.round(by_column[:, 0], 3)}\n"
        f"en: with axis 0 the first column should be [-1.225, 0, 1.225], got {np.round(by_column[:, 0], 3)}"
    )
    assert np.allclose(by_row, [[-1.0, 1.0]] * 3, atol=1e-3), (
        f"it: con asse 1 ogni riga (1, 10), (3, 20), (5, 30) diventa (-1, 1), ottenuto {np.round(by_row, 3).tolist()}\n"
        f"en: with axis 1 each row (1, 10), (3, 20), (5, 30) becomes (-1, 1), got {np.round(by_row, 3).tolist()}"
    )


def test_variance_uses_one_over_n():
    """it: la varianza ha il fattore 1/n: con due soli valori si ottiene -1 e 1
    en: the variance has the factor 1/n: with only two values you get -1 and 1"""
    y = normalize(np.array([[1.0], [3.0]]), 0)
    assert np.allclose(y.ravel(), [-1.0, 1.0], atol=1e-3), (
        f"it: con due valori atteso [-1, 1], ottenuto {np.round(y.ravel(), 3)} (usa x.var(), non ddof=1)\n"
        f"en: with two values expected [-1, 1], got {np.round(y.ravel(), 3)} (use x.var(), not ddof=1)"
    )


def test_gamma_and_beta():
    """it: gamma e beta, anche come vettori per feature, scalano e spostano dopo la normalizzazione
    en: gamma and beta, also as per-feature vectors, scale and shift after normalizing"""
    x = np.array([[2.0], [4.0], [6.0], [8.0]])
    y = normalize(x, 0, gamma=2.0, beta=1.0)
    assert np.allclose(y.ravel(), [-1.683, 0.106, 1.894, 3.683], atol=1e-3), (
        f"it: con gamma = 2 e beta = 1 atteso [-1.683, 0.106, 1.894, 3.683], ottenuto {np.round(y.ravel(), 3)}\n"
        f"en: with gamma = 2 and beta = 1 expected [-1.683, 0.106, 1.894, 3.683], got {np.round(y.ravel(), 3)}"
    )
    m = np.array([[1.0, 10.0], [3.0, 20.0], [5.0, 30.0]])
    z = normalize(m, 0, gamma=np.array([1.0, 2.0]), beta=np.array([0.0, 10.0]))
    assert np.allclose(z[:, 1], [10 - 2.449, 10.0, 10 + 2.449], atol=1e-3), (
        f"it: la seconda colonna con gamma = 2 e beta = 10 dovrebbe essere [7.551, 10, 12.449], ottenuto {np.round(z[:, 1], 3)}\n"
        f"en: the second column with gamma = 2 and beta = 10 should be [7.551, 10, 12.449], got {np.round(z[:, 1], 3)}"
    )


def test_eps_inside_the_root():
    """it: eps sta dentro la radice, e una colonna costante non produce NaN
    en: eps goes inside the square root, and a constant column does not give NaN"""
    flat = normalize(np.array([[5.0], [5.0], [5.0]]), 0, beta=0.5)
    assert np.all(np.isfinite(flat)) and np.allclose(flat, 0.5), (
        f"it: una colonna costante deve dare beta = 0.5 ovunque, ottenuto {flat.ravel()}\n"
        f"en: a constant column must give beta = 0.5 everywhere, got {flat.ravel()}"
    )
    tiny = np.array([[0.0], [0.01]])
    y = normalize(tiny, 0, eps=1e-5)
    assert np.allclose(y.ravel(), [-0.845, 0.845], atol=1e-3), (
        f"it: con eps = 1e-5 dentro la radice atteso [-0.845, 0.845], ottenuto {np.round(y.ravel(), 3)}\n"
        f"en: with eps = 1e-5 inside the root expected [-0.845, 0.845], got {np.round(y.ravel(), 3)}"
    )
    exact = normalize(tiny, 0, eps=0.0)
    assert np.allclose(exact.ravel(), [-1.0, 1.0], atol=1e-6), (
        f"it: con eps = 0 atteso [-1, 1], ottenuto {np.round(exact.ravel(), 6)}\n"
        f"en: with eps = 0 expected [-1, 1], got {np.round(exact.ravel(), 6)}"
    )


def test_input_is_not_modified():
    """it: la funzione non modifica la matrice di ingresso
    en: the function does not modify the input matrix"""
    x = np.array([[1.0, 10.0], [3.0, 20.0], [5.0, 30.0]])
    before = x.copy()
    normalize(x, 0)
    normalize(x, 1)
    assert np.array_equal(x, before), (
        f"it: l'ingresso è cambiato: ora vale {x.tolist()}. Non scrivere su x (niente x -= media)\n"
        f"en: the input changed: it is now {x.tolist()}. Do not write into x (no x -= mean)"
    )
