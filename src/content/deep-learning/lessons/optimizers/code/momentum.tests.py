import numpy as np


def grad_parabola(p):
    return 2 * p


def grad_valley(p):
    # f(x, y) = (x^2 + 25 y^2) / 2
    return np.array([p[0], 25 * p[1]])


def test_length():
    """it: restituisce steps + 1 punti (il punto di partenza piu' uno per passo)
    en: returns steps + 1 points (the starting point plus one per step)"""
    history = momentum_descent(grad_parabola, np.array([1.0]), 0.1, 0.9, 5)
    assert len(history) == 6, (
        f"it: con steps=5 servono 6 punti, ne ho trovati {len(history)}\n"
        f"en: expected 6 points for steps=5, got {len(history)}"
    )


def test_first_steps():
    """it: su f(x) = x^2 con eta = 0.1 e beta = 0.9 da x = 1 si ottiene 0.8, 0.46, 0.062, -0.3086
    en: on f(x) = x^2 with eta = 0.1 and beta = 0.9 from x = 1 you get 0.8, 0.46, 0.062, -0.3086"""
    history = momentum_descent(grad_parabola, np.array([1.0]), 0.1, 0.9, 4)
    expected = [1.0, 0.8, 0.46, 0.062, -0.3086]
    for k, want in enumerate(expected):
        assert np.allclose(history[k], [want]), (
            f"it: al passo {k} atteso {want}, ottenuto {history[k]}\n"
            f"en: at step {k} expected {want}, got {history[k]}"
        )


def test_beta_zero_is_plain_descent():
    """it: con beta = 0 il momentum coincide con la discesa del gradiente (x viene moltiplicato per 0.8)
    en: with beta = 0 momentum equals plain gradient descent (x is multiplied by 0.8)"""
    history = momentum_descent(grad_parabola, np.array([1.0]), 0.1, 0.0, 3)
    for k in range(4):
        assert np.allclose(history[k], [0.8 ** k]), (
            f"it: con beta = 0 al passo {k} atteso {0.8 ** k}, ottenuto {history[k]}\n"
            f"en: with beta = 0 at step {k} expected {0.8 ** k}, got {history[k]}"
        )


def test_faster_than_gd_on_the_valley():
    """it: sulla valle allungata, dopo 40 passi il momentum e' almeno 10 volte piu' vicino al minimo della discesa semplice
    en: on the elongated valley, after 40 steps momentum is at least 10 times closer to the minimum than plain descent"""
    x0 = np.array([2.0, 0.8])
    plain = momentum_descent(grad_valley, x0, 0.05, 0.0, 40)[-1]
    heavy = momentum_descent(grad_valley, x0, 0.05, 0.8, 40)[-1]
    d_plain = np.linalg.norm(plain)
    d_heavy = np.linalg.norm(heavy)
    assert d_heavy < d_plain / 10, (
        f"it: distanza dal minimo: discesa semplice {d_plain:.4f}, momentum {d_heavy:.4f} (atteso < {d_plain / 10:.4f})\n"
        f"en: distance from the minimum: plain descent {d_plain:.4f}, momentum {d_heavy:.4f} (expected < {d_plain / 10:.4f})"
    )


def test_points_are_independent():
    """it: i punti della storia sono copie distinte, non lo stesso array modificato
    en: the points in the history are distinct copies, not the same array modified in place"""
    history = momentum_descent(grad_parabola, np.array([1.0, 2.0]), 0.1, 0.9, 3)
    assert np.allclose(history[0], [1.0, 2.0]), (
        f"it: history[0] e' diventato {history[0]}: aggiungi x.copy(), non x\n"
        f"en: history[0] changed to {history[0]}: append x.copy(), not x"
    )
    assert np.allclose(history[1], [0.8, 1.6]), (
        f"it: history[1] e' diventato {history[1]} (atteso (0.8, 1.6)): aggiungi x.copy(), non x\n"
        f"en: history[1] changed to {history[1]} (expected (0.8, 1.6)): append x.copy(), not x"
    )
