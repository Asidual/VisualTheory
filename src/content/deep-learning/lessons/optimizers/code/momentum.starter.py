import numpy as np


def momentum_descent(grad, x0, lr, beta, steps):
    """it: restituisce la lista dei punti [x_0, ..., x_steps] (steps + 1 array NumPy) del momentum.
    en: returns the list of points [x_0, ..., x_steps] (steps + 1 NumPy arrays) of momentum.

    grad: funzione che dato x restituisce il gradiente / function returning the gradient at x
    x0:   punto di partenza / starting point
    lr:   learning rate (eta)
    beta: coefficiente di inerzia / inertia coefficient
    """
    x = np.array(x0, dtype=float)
    v = np.zeros_like(x)  # velocita' / velocity, v_0 = 0
    history = [x.copy()]
    for _ in range(steps):
        g = grad(x)
        # TODO: update v with v = beta * v + g, then move x against v
        # TODO: aggiorna v con v = beta * v + g, poi sposta x contro v
        history.append(x.copy())
    return history


# Prova: f(x) = x^2 ha gradiente 2x / Try it: f(x) = x^2 has gradient 2x
path = momentum_descent(lambda p: 2 * p, [1.0], lr=0.1, beta=0.9, steps=4)
for k, p in enumerate(path):
    print(k, p)
