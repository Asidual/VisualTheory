import numpy as np

X4 = np.array([-1.0, 0.0, 1.0, 2.0])
Y4 = np.array([-1.0, 1.0, 1.0, 4.0])
ORDER4 = np.array([0, 1, 2, 3])


def test_iterations_per_epoch():
    """it: ceil(N/B) iterazioni per epoca, anche quando B non divide N
    en: ceil(N/B) iterations per epoch, even when B does not divide N"""
    assert iterations_per_epoch(10000, 64) == 157, (
        f"it: con N=10000 e B=64 servono 157 iterazioni (156.25 arrotondato per eccesso), ottenuto {iterations_per_epoch(10000, 64)}\n"
        f"en: with N=10000 and B=64 you need 157 iterations (156.25 rounded up), got {iterations_per_epoch(10000, 64)}"
    )
    assert iterations_per_epoch(100, 10) == 10, (
        f"it: con N=100 e B=10 servono 10 iterazioni, ottenuto {iterations_per_epoch(100, 10)}\n"
        f"en: with N=100 and B=10 you need 10 iterations, got {iterations_per_epoch(100, 10)}"
    )
    assert iterations_per_epoch(50, 1) == 50, (
        f"it: con B=1 le iterazioni sono N, ottenuto {iterations_per_epoch(50, 1)}\n"
        f"en: with B=1 the iterations are N, got {iterations_per_epoch(50, 1)}"
    )


def test_full_batch_is_gradient_descent():
    """it: con B = N un'epoca e' un solo passo di discesa del gradiente: da (0, 0) con eta = 0.1 porta a (0.5, 0.25)
    en: with B = N one epoch is a single gradient descent step: from (0, 0) with eta = 0.1 it gives (0.5, 0.25)"""
    w, b = sgd_epoch(0.0, 0.0, X4, Y4, ORDER4, 4, 0.1)
    assert np.allclose([w, b], [0.5, 0.25]), (
        f"it: atteso (0.5, 0.25) (gradiente esatto (-5, -2.5)), ottenuto ({w}, {b})\n"
        f"en: expected (0.5, 0.25) (exact gradient (-5, -2.5)), got ({w}, {b})"
    )


def test_two_batches():
    """it: con B = 2 ci sono due aggiornamenti, e il secondo parte dai parametri aggiornati dal primo
    en: with B = 2 there are two updates, and the second starts from the parameters updated by the first"""
    w, b = sgd_epoch(0.0, 0.0, X4, Y4, ORDER4, 2, 0.1)
    assert np.allclose([w, b], [0.95, 0.47]), (
        f"it: atteso (0.95, 0.47) (primo batch: gradiente (-1, 0), poi il secondo batch dai nuovi parametri), ottenuto ({w}, {b})\n"
        f"en: expected (0.95, 0.47) (first batch: gradient (-1, 0), then the second batch from the new parameters), got ({w}, {b})"
    )


def test_last_batch_is_smaller():
    """it: con N = 4 e B = 3 il secondo batch ha un solo esempio e non va scartato
    en: with N = 4 and B = 3 the second batch has a single example and must not be dropped"""
    w, b = sgd_epoch(0.0, 0.0, X4, Y4, ORDER4, 3, 0.1)
    assert np.allclose([w, b], [1.6, 0.8]), (
        f"it: atteso (1.6, 0.8) (due aggiornamenti: batch da 3 esempi e batch da 1), ottenuto ({w}, {b})\n"
        f"en: expected (1.6, 0.8) (two updates: a batch of 3 examples and a batch of 1), got ({w}, {b})"
    )


def test_uses_the_given_order():
    """it: i batch si formano seguendo order, non gli indici in sequenza
    en: batches are formed following order, not the indices in sequence"""
    w, b = sgd_epoch(0.0, 0.0, X4, Y4, np.array([3, 2, 1, 0]), 2, 0.1)
    assert np.allclose([w, b], [0.96, 0.49]), (
        f"it: con order = [3, 2, 1, 0] atteso (0.96, 0.49), ottenuto ({w}, {b}): usa order[start:start + batch_size]\n"
        f"en: with order = [3, 2, 1, 0] expected (0.96, 0.49), got ({w}, {b}): use order[start:start + batch_size]"
    )


def test_converges_over_many_epochs():
    """it: su dati senza rumore (y = 2x + 1) l'SGD con mescolamento a ogni epoca arriva a w = 2, b = 1
    en: on noiseless data (y = 2x + 1) SGD with reshuffling every epoch reaches w = 2, b = 1"""
    rng = np.random.default_rng(0)
    x = np.linspace(-2.0, 2.0, 20)
    y = 2.0 * x + 1.0
    w, b = 0.0, 0.0
    for _ in range(300):
        w, b = sgd_epoch(w, b, x, y, rng.permutation(len(x)), 4, 0.05)
    assert abs(w - 2.0) < 1e-3 and abs(b - 1.0) < 1e-3, (
        f"it: dopo 300 epoche atteso (2, 1), ottenuto ({w:.4f}, {b:.4f})\n"
        f"en: after 300 epochs expected (2, 1), got ({w:.4f}, {b:.4f})"
    )
