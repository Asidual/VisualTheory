import numpy as np


def gradient_descent(grad, x0, lr, steps):
    """it: restituisce la lista dei punti [x_0, x_1, ..., x_steps] (steps + 1 array NumPy).
    en: returns the list of points [x_0, x_1, ..., x_steps] (steps + 1 NumPy arrays).

    grad: funzione che dato x restituisce il gradiente / function returning the gradient at x
    x0:   punto di partenza / starting point
    lr:   learning rate (eta)
    """
    x = np.array(x0, dtype=float)
    history = [x.copy()]
    for _ in range(steps):
        # TODO: update x moving against the gradient / aggiorna x muovendoti contro il gradiente
        history.append(x.copy())
    return history


# Prova: f(x, y) = x^2 + y^2 ha gradiente (2x, 2y) / Try it: f(x, y) = x^2 + y^2 has gradient (2x, 2y)
path = gradient_descent(lambda p: 2 * p, [1.6, 1.2], lr=0.1, steps=3)
for k, p in enumerate(path):
    print(k, p)
