import numpy as np


def grad_bowl(p):
    # f(x, y) = x^2 + 25 y^2
    return np.array([2 * p[0], 50 * p[1]])


def test_length():
    """it: restituisce steps + 1 punti (il punto di partenza piu' uno per passo)
    en: returns steps + 1 points (the starting point plus one per step)"""
    history = adam(grad_bowl, [1.0, 1.0], 0.1, 5)
    assert len(history) == 6, (
        f"it: con steps=5 servono 6 punti, ne ho trovati {len(history)}\n"
        f"en: expected 6 points for steps=5, got {len(history)}"
    )


def test_first_step_has_size_lr():
    """it: il primo passo vale esattamente lr in ogni coordinata (con la correzione del bias), anche se i gradienti sono 2 e 50
    en: the first step is exactly lr in every coordinate (with the bias correction), even though the gradients are 2 and 50"""
    history = adam(grad_bowl, [1.0, 1.0], 0.1, 1)
    assert np.allclose(history[1], [0.9, 0.9], atol=1e-6), (
        f"it: atteso (0.9, 0.9) dopo un passo, ottenuto {history[1]}. Senza correzione del bias il passo sarebbe 3.16 volte piu' lungo.\n"
        f"en: expected (0.9, 0.9) after one step, got {history[1]}. Without the bias correction the step would be 3.16 times longer."
    )


def test_two_steps():
    """it: i due passi a mano dell'esercizio carta e penna portano a (0.800412, 0.800412)
    en: the two hand-computed steps of the pen-and-paper exercise lead to (0.800412, 0.800412)"""
    history = adam(grad_bowl, [1.0, 1.0], 0.1, 2)
    assert np.allclose(history[2], [0.800412, 0.800412], atol=1e-5), (
        f"it: atteso (0.800412, 0.800412) dopo due passi, ottenuto {history[2]}\n"
        f"en: expected (0.800412, 0.800412) after two steps, got {history[2]}"
    )


def test_scale_invariance():
    """it: moltiplicare il gradiente per 1000 non cambia il percorso di Adam
    en: multiplying the gradient by 1000 does not change Adam's path"""
    a = adam(grad_bowl, [1.0, 1.0], 0.1, 5)
    b = adam(lambda p: 1000 * grad_bowl(p), [1.0, 1.0], 0.1, 5)
    assert np.allclose(a, b, atol=1e-6), (
        f"it: i percorsi differiscono: {a[-1]} contro {b[-1]}. Hai diviso per sqrt(s_hat)?\n"
        f"en: the paths differ: {a[-1]} versus {b[-1]}. Did you divide by sqrt(s_hat)?"
    )


def test_converges_on_the_valley():
    """it: sulla valle x^2/2 + 25 y^2/2 da (2, 0.8), con lr = 0.1, dopo 100 passi si e' a distanza < 0.05 dal minimo
    en: on the valley x^2/2 + 25 y^2/2 from (2, 0.8), with lr = 0.1, after 100 steps you are within 0.05 of the minimum"""
    history = adam(lambda p: np.array([p[0], 25 * p[1]]), [2.0, 0.8], 0.1, 100)
    d = np.linalg.norm(history[-1])
    assert d < 0.05, (
        f"it: dopo 100 passi la distanza dal minimo e' {d:.4f}, atteso < 0.05\n"
        f"en: after 100 steps the distance from the minimum is {d:.4f}, expected < 0.05"
    )


def test_points_are_independent():
    """it: i punti della storia sono copie distinte, non lo stesso array modificato
    en: the points in the history are distinct copies, not the same array modified in place"""
    history = adam(grad_bowl, [1.0, 2.0], 0.1, 3)
    assert np.allclose(history[0], [1.0, 2.0]), (
        f"it: history[0] e' diventato {history[0]}: aggiungi x.copy(), non x\n"
        f"en: history[0] changed to {history[0]}: append x.copy(), not x"
    )
    assert np.allclose(history[1], [0.9, 1.9], atol=1e-6), (
        f"it: history[1] e' diventato {history[1]} (atteso (0.9, 1.9)): aggiungi x.copy(), non x\n"
        f"en: history[1] changed to {history[1]} (expected (0.9, 1.9)): append x.copy(), not x"
    )
