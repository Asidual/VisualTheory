import numpy as np


def grad_bowl(p):
    return 2 * p


def test_length():
    """it: restituisce steps + 1 punti (il punto di partenza più uno per passo)
    en: returns steps + 1 points (the starting point plus one per step)"""
    history = gradient_descent(grad_bowl, np.array([1.0, 1.0]), 0.1, 5)
    assert len(history) == 6, (
        f"it: con steps=5 servono 6 punti, ne ho trovati {len(history)}\n"
        f"en: expected 6 points for steps=5, got {len(history)}"
    )


def test_first_step():
    """it: un passo su f(x) = x^2 con eta = 0.1 da x = 1 porta a 0.8
    en: one step on f(x) = x^2 with eta = 0.1 from x = 1 gives 0.8"""
    history = gradient_descent(grad_bowl, np.array([1.0]), 0.1, 1)
    assert np.allclose(history[0], [1.0]), (
        f"it: history[0] deve essere il punto di partenza, invece è {history[0]}\n"
        f"en: history[0] should be the starting point, got {history[0]}"
    )
    assert np.allclose(history[1], [0.8]), (
        f"it: atteso x1 = 0.8 (1 - 0.1 * 2), ottenuto {history[1]}\n"
        f"en: expected x1 = 0.8 (1 - 0.1 * 2), got {history[1]}"
    )


def test_converges():
    """it: da (1.6, 1.2) con eta = 0.1 arriva a (0, 0) dopo 200 passi
    en: from (1.6, 1.2) with eta = 0.1 it reaches (0, 0) after 200 steps"""
    history = gradient_descent(grad_bowl, np.array([1.6, 1.2]), 0.1, 200)
    assert np.allclose(history[-1], [0.0, 0.0], atol=1e-6), (
        f"it: atteso (0, 0), ottenuto {history[-1]}\n"
        f"en: expected (0, 0), got {history[-1]}"
    )


def test_points_are_independent():
    """it: i punti della storia sono copie distinte, non lo stesso array modificato
    en: the points in the history are distinct copies, not the same array modified in place"""
    history = gradient_descent(grad_bowl, np.array([1.0, 2.0]), 0.1, 3)
    assert np.allclose(history[0], [1.0, 2.0]), (
        f"it: history[0] è diventato {history[0]}: aggiungi x.copy(), non x\n"
        f"en: history[0] changed to {history[0]}: append x.copy(), not x"
    )
    assert np.allclose(history[3], [0.512, 1.024]), (
        f"it: dopo 3 passi atteso (0.512, 1.024), ottenuto {history[3]}\n"
        f"en: expected (0.512, 1.024) after 3 steps, got {history[3]}"
    )
