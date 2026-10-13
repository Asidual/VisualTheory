import numpy as np


def bowl(p):
    return p[0] ** 2 + 3 * p[1] ** 2


def test_shape():
    """it: restituisce un array con una componente per variabile
    en: returns an array with one component per variable"""
    g = numerical_gradient(bowl, np.array([1.0, 2.0]))
    assert np.shape(g) == (2,), (
        f"it: atteso un array di forma (2,), ottenuto forma {np.shape(g)}\n"
        f"en: expected an array of shape (2,), got shape {np.shape(g)}"
    )


def test_bowl_gradient():
    """it: il gradiente di x^2 + 3y^2 in (1.5, 0.5) è (3, 3)
    en: the gradient of x^2 + 3y^2 at (1.5, 0.5) is (3, 3)"""
    g = numerical_gradient(bowl, np.array([1.5, 0.5]))
    assert np.allclose(g, [3.0, 3.0], atol=1e-6), (
        f"it: atteso (3, 3) = (2x, 6y), ottenuto {g}\n"
        f"en: expected (3, 3) = (2x, 6y), got {g}"
    )


def test_three_variables():
    """it: funziona con più di due variabili: il gradiente di x*y*z in (1, 2, 3) è (6, 3, 2)
    en: works with more than two variables: the gradient of x*y*z at (1, 2, 3) is (6, 3, 2)"""
    g = numerical_gradient(lambda p: p[0] * p[1] * p[2], np.array([1.0, 2.0, 3.0]))
    assert np.allclose(g, [6.0, 3.0, 2.0], atol=1e-6), (
        f"it: atteso (yz, xz, xy) = (6, 3, 2), ottenuto {g}\n"
        f"en: expected (yz, xz, xy) = (6, 3, 2), got {g}"
    )


def test_saddle_is_zero_at_origin():
    """it: sulla sella x^2 - y^2 il gradiente nell'origine è (0, 0)
    en: on the saddle x^2 - y^2 the gradient at the origin is (0, 0)"""
    g = numerical_gradient(lambda p: p[0] ** 2 - p[1] ** 2, np.array([0.0, 0.0]))
    assert np.allclose(g, [0.0, 0.0], atol=1e-6), (
        f"it: atteso (0, 0), ottenuto {g}\n"
        f"en: expected (0, 0), got {g}"
    )


def test_valley_matches_formula():
    """it: nella valle (1 - x)^2 + 10 (y - x^2)^2 il gradiente in (0, 1) è (-2, 20)
    en: on the valley (1 - x)^2 + 10 (y - x^2)^2 the gradient at (0, 1) is (-2, 20)"""
    valley = lambda p: (1 - p[0]) ** 2 + 10 * (p[1] - p[0] ** 2) ** 2
    g = numerical_gradient(valley, np.array([0.0, 1.0]))
    assert np.allclose(g, [-2.0, 20.0], atol=1e-4), (
        f"it: atteso (-2, 20), ottenuto {g}\n"
        f"en: expected (-2, 20), got {g}"
    )


def test_input_is_not_modified():
    """it: il punto x passato in ingresso non viene modificato
    en: the input point x is not modified"""
    x = np.array([1.5, 0.5])
    numerical_gradient(bowl, x)
    assert np.allclose(x, [1.5, 0.5]), (
        f"it: x è diventato {x}: lavora su una copia (x + e), non modificare x\n"
        f"en: x became {x}: work on a copy (x + e), do not modify x"
    )
