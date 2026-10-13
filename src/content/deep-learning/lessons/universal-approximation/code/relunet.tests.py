import numpy as np


def _grid():
    return np.linspace(-2, 2, 401)


def _knots(m):
    return [-2 + 4 * (j + 1) / (m + 1) for j in range(m)]


def test_design_matrix_values():
    """it: la prima colonna è di 1, la colonna j + 1 vale ReLU(x - nodo j); x e nodi possono avere lunghezze diverse
    en: the first column is ones, column j + 1 is ReLU(x - knot j); x and knots may have different lengths"""
    phi = np.asarray(design_matrix([0.0, 1.0, 2.0], [0.5, 1.5]))
    expected = np.array([[1, 0, 0], [1, 0.5, 0], [1, 1.5, 0.5]])
    assert phi.shape == (3, 3), (
        f"it: forma attesa (3, 3), ottenuta {phi.shape}\n"
        f"en: expected shape (3, 3), got {phi.shape}"
    )
    assert np.allclose(phi, expected), (
        f"it: matrice attesa\n{expected}\nottenuta\n{phi}\n"
        f"en: expected matrix\n{expected}\ngot\n{phi}"
    )


def test_design_matrix_same_length():
    """it: con tanti punti quanti nodi la matrice resta un prodotto «tutti con tutti», non elemento per elemento
    en: with as many points as knots the matrix is still all-pairs, not element by element"""
    phi = np.asarray(design_matrix([0.0, 1.0, 2.0], [0.5, 1.5, 2.5]))
    expected = np.array([[1, 0, 0, 0], [1, 0.5, 0, 0], [1, 1.5, 0.5, 0]])
    assert np.allclose(phi, expected), (
        f"it: matrice attesa\n{expected}\nottenuta\n{phi}\n"
        f"en: expected matrix\n{expected}\ngot\n{phi}"
    )


def test_triangle_is_exact():
    """it: con nodi in -1, 0, 1 i pesi del triangolo sono c = 0 e v = (1, -2, 1)
    en: with knots at -1, 0, 1 the weights of the triangle are c = 0 and v = (1, -2, 1)"""
    x = _grid()
    tri = np.maximum(0.0, 1 - np.abs(x))
    c, v = fit_relu_net(x, tri, [-1, 0, 1])
    assert abs(c) < 1e-8, (
        f"it: atteso c = 0, ottenuto {c}\n"
        f"en: expected c = 0, got {c}"
    )
    assert np.allclose(v, [1, -2, 1], atol=1e-8), (
        f"it: attesi pesi (1, -2, 1), ottenuti {v}\n"
        f"en: expected weights (1, -2, 1), got {v}"
    )


def test_constant_is_fitted():
    """it: il bias c è un parametro libero: 3 + ReLU(x - 0.5) dà c = 3 e v = (1)
    en: the bias c is a free parameter: 3 + ReLU(x - 0.5) gives c = 3 and v = (1)"""
    x = _grid()
    y = 3 + np.maximum(0.0, x - 0.5)
    c, v = fit_relu_net(x, y, [0.5])
    assert abs(c - 3) < 1e-8 and np.allclose(v, [1], atol=1e-8), (
        f"it: attesi c = 3 e v = (1), ottenuti c = {c}, v = {v}\n"
        f"en: expected c = 3 and v = (1), got c = {c}, v = {v}"
    )


def test_weights_follow_the_order_of_the_knots():
    """it: se i nodi sono dati in ordine (1, -1, 0), anche i pesi sono nell'ordine (1, 1, -2)
    en: if the knots are given in the order (1, -1, 0), the weights come in the order (1, 1, -2)"""
    x = _grid()
    tri = np.maximum(0.0, 1 - np.abs(x))
    c, v = fit_relu_net(x, tri, [1, -1, 0])
    assert np.allclose(v, [1, 1, -2], atol=1e-8), (
        f"it: attesi pesi (1, 1, -2) per nodi (1, -1, 0), ottenuti {v}\n"
        f"en: expected weights (1, 1, -2) for knots (1, -1, 0), got {v}"
    )


def test_inputs_are_not_modified():
    """it: x, y e nodi restano identici dopo la chiamata (niente sort sul posto)
    en: x, y and knots are unchanged after the call (no in-place sort)"""
    x = _grid()
    y = np.sin(x)
    knots = np.array([1.0, -1.0, 0.0])
    x0, y0, k0 = x.copy(), y.copy(), knots.copy()
    fit_relu_net(x, y, knots)
    assert np.array_equal(x, x0) and np.array_equal(y, y0), (
        "it: x o y sono stati modificati\n"
        "en: x or y was modified"
    )
    assert np.array_equal(knots, k0), (
        f"it: i nodi sono stati modificati: {knots}\n"
        f"en: the knots were modified: {knots}"
    )


def test_wave_error_shrinks():
    """it: sull'onda cos(pi x / 2) l'errore massimo è circa 0.198 con 6 neuroni e sotto 0.02 con 24
    en: on the wave cos(pi x / 2) the maximum error is about 0.198 with 6 neurons and below 0.02 with 24"""
    x = _grid()
    y = np.cos(np.pi * x / 2)
    errors = []
    for m in (6, 24):
        knots = _knots(m)
        c, v = fit_relu_net(x, y, knots)
        errors.append(np.max(np.abs(predict(x, knots, c, v) - y)))
    assert 0.19 < errors[0] < 0.21, (
        f"it: con 6 neuroni atteso un errore massimo di circa 0.198, ottenuto {errors[0]:.4f}\n"
        f"en: with 6 neurons expected a maximum error of about 0.198, got {errors[0]:.4f}"
    )
    assert errors[1] < 0.02, (
        f"it: con 24 neuroni atteso un errore massimo sotto 0.02, ottenuto {errors[1]:.4f}\n"
        f"en: with 24 neurons expected a maximum error below 0.02, got {errors[1]:.4f}"
    )


def test_predict():
    """it: predict(x, nodi, c, v) calcola c + somma di v[j] * ReLU(x - nodo j), anche per x dato come lista
    en: predict(x, knots, c, v) computes c + sum of v[j] * ReLU(x - knot j), also for x given as a list"""
    out = np.asarray(predict([-1.0, 0.0, 0.5, 1.0, 2.0], [-1, 0, 1], 0.0, [1, -2, 1]))
    assert np.allclose(out, [0, 1, 0.5, 0, 0]), (
        f"it: attesi i valori del triangolo (0, 1, 0.5, 0, 0), ottenuti {out}\n"
        f"en: expected the triangle values (0, 1, 0.5, 0, 0), got {out}"
    )
    shifted = np.asarray(predict([0.0], [-1, 0, 1], 2.0, [1, -2, 1]))
    assert np.allclose(shifted, [3.0]), (
        f"it: il bias c = 2 va sommato: atteso 3, ottenuto {shifted}\n"
        f"en: the bias c = 2 must be added: expected 3, got {shifted}"
    )
