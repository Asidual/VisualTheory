import numpy as np


def adam(grad, x0, lr, steps, beta1=0.9, beta2=0.999, eps=1e-8):
    """it: restituisce la lista dei punti [x_0, ..., x_steps] (steps + 1 array NumPy) di Adam.
    en: returns the list of points [x_0, ..., x_steps] (steps + 1 NumPy arrays) of Adam.

    grad:  funzione che dato x restituisce il gradiente / function returning the gradient at x
    x0:    punto di partenza / starting point
    lr:    learning rate (eta)
    beta1: coefficiente della media del gradiente / coefficient of the gradient average
    beta2: coefficiente della media dei quadrati / coefficient of the average of the squares
    """
    x = np.array(x0, dtype=float)
    m = np.zeros_like(x)  # media mobile del gradiente / moving average of the gradient
    s = np.zeros_like(x)  # media mobile dei quadrati / moving average of the squares
    history = [x.copy()]
    for k in range(1, steps + 1):
        g = grad(x)
        # TODO: update m and s, correct their bias with 1 - beta**k, then move x
        # TODO: aggiorna m e s, correggi il loro bias con 1 - beta**k, poi sposta x
        history.append(x.copy())
    return history


# Prova: f(x, y) = x^2 + 25 y^2 ha gradiente (2x, 50y) / Try it: f(x, y) = x^2 + 25 y^2 has gradient (2x, 50y)
path = adam(lambda p: np.array([2 * p[0], 50 * p[1]]), [1.0, 1.0], lr=0.1, steps=2)
for k, p in enumerate(path):
    print(k, p)
