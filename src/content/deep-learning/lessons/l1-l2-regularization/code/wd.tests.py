import numpy as np


def grad_shift(t):
    # L(theta) = (theta - 3)^2
    return 2 * (t - 3)


def test_length_and_start():
    """it: restituisce steps + 1 punti e il primo è theta0
    en: returns steps + 1 points and the first one is theta0"""
    history = weight_decay_gd(grad_shift, [2.0], 0.1, 0.5, 4)
    assert len(history) == 5, (
        f"it: con steps=4 servono 5 punti, ne ho trovati {len(history)}\n"
        f"en: expected 5 points for steps=4, got {len(history)}"
    )
    assert np.allclose(history[0], [2.0]), (
        f"it: history[0] deve essere theta0 = 2, invece è {history[0]}\n"
        f"en: history[0] should be theta0 = 2, got {history[0]}"
    )


def test_worked_example():
    """it: l'esempio svolto: da theta = 2 con eta = 0.1 e lam = 0.5 si va a 2.1 e poi a 2.175
    en: the worked example: from theta = 2 with eta = 0.1 and lam = 0.5 we go to 2.1 and then 2.175"""
    history = weight_decay_gd(grad_shift, [2.0], 0.1, 0.5, 2)
    assert np.allclose(history[1], [2.1]), (
        f"it: atteso theta_1 = 0.95*2 + 0.1*2 = 2.1, ottenuto {history[1]}\n"
        f"en: expected theta_1 = 0.95*2 + 0.1*2 = 2.1, got {history[1]}"
    )
    assert np.allclose(history[2], [2.175]), (
        f"it: atteso theta_2 = 0.95*2.1 + 0.1*1.8 = 2.175 (il gradiente va calcolato in theta_1), ottenuto {history[2]}\n"
        f"en: expected theta_2 = 0.95*2.1 + 0.1*1.8 = 2.175 (the gradient is evaluated at theta_1), got {history[2]}"
    )


def test_lambda_zero_is_plain_descent():
    """it: con lam = 0 si ottiene la discesa del gradiente della lezione 2.2
    en: with lam = 0 we get the plain gradient descent of lesson 2.2"""
    history = weight_decay_gd(lambda t: 2 * t, [1.0, 2.0], 0.1, 0.0, 3)
    assert np.allclose(history[3], [0.512, 1.024]), (
        f"it: senza penalità atteso (0.512, 1.024) dopo 3 passi, ottenuto {history[3]}\n"
        f"en: without a penalty expected (0.512, 1.024) after 3 steps, got {history[3]}"
    )


def test_pure_decay_is_geometric():
    """it: con gradiente nullo ogni passo moltiplica theta per (1 - eta*lam), non per (1 - lam)
    en: with a zero gradient every step multiplies theta by (1 - eta*lam), not by (1 - lam)"""
    history = weight_decay_gd(lambda t: np.zeros_like(t), [4.0, -2.0], 0.1, 0.5, 3)
    assert np.allclose(history[3], np.array([4.0, -2.0]) * 0.95 ** 3), (
        f"it: atteso theta_0 * 0.95^3 = {np.array([4.0, -2.0]) * 0.95 ** 3}, ottenuto {history[3]}\n"
        f"en: expected theta_0 * 0.95^3 = {np.array([4.0, -2.0]) * 0.95 ** 3}, got {history[3]}"
    )


def test_vector_step():
    """it: due pesi con target diversi si aggiornano ciascuno con il proprio gradiente
    en: two weights with different targets are each updated with their own gradient"""
    target = np.array([3.0, 0.0])
    history = weight_decay_gd(lambda t: 2 * (t - target), [1.0, -1.0], 0.1, 0.5, 1)
    assert np.allclose(history[1], [1.35, -0.75]), (
        f"it: atteso (1.35, -0.75), ottenuto {history[1]}\n"
        f"en: expected (1.35, -0.75), got {history[1]}"
    )


def test_converges_to_ridge_solution():
    """it: converge al minimo di J, theta = 6/2.5 = 2.4, più vicino all'origine del minimo della sola loss (3)
    en: converges to the minimum of J, theta = 6/2.5 = 2.4, closer to the origin than the minimum of the loss alone (3)"""
    history = weight_decay_gd(grad_shift, [0.0], 0.1, 0.5, 400)
    assert np.allclose(history[-1], [2.4], atol=1e-6), (
        f"it: atteso 2.4 (e non 3: la penalità tira verso 0), ottenuto {history[-1]}\n"
        f"en: expected 2.4 (not 3: the penalty pulls toward 0), got {history[-1]}"
    )


def test_points_are_independent_and_input_untouched():
    """it: i punti della storia sono copie distinte e theta0 non viene modificato
    en: the points in the history are distinct copies and theta0 is not modified"""
    start = np.array([1.0, 2.0])
    history = weight_decay_gd(lambda t: 2 * t, start, 0.1, 0.5, 3)
    assert np.allclose(start, [1.0, 2.0]), (
        f"it: theta0 è stato modificato sul posto: ora vale {start}\n"
        f"en: theta0 was modified in place: it is now {start}"
    )
    assert np.allclose(history[0], [1.0, 2.0]), (
        f"it: history[0] è diventato {history[0]}: aggiungi theta.copy(), non theta\n"
        f"en: history[0] changed to {history[0]}: append theta.copy(), not theta"
    )
    assert history[1] is not history[2] and not np.shares_memory(history[1], history[2]), (
        "it: due punti della storia condividono la stessa memoria\n"
        "en: two points of the history share the same memory"
    )
