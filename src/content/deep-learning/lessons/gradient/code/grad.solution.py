import numpy as np


def numerical_gradient(f, x, h=1e-5):
    """it: stima il gradiente di f in x con la differenza centrata (un array con una componente per variabile).
    en: estimates the gradient of f at x with the central difference (an array with one component per variable).

    f: funzione che prende un array NumPy e restituisce un numero / function of a NumPy array returning a number
    x: punto in cui calcolare il gradiente / point where the gradient is computed
    h: passo piccolo / small step
    """
    x = np.array(x, dtype=float)
    grad = np.zeros_like(x)
    for i in range(len(x)):
        e = np.zeros_like(x)
        e[i] = h
        grad[i] = (f(x + e) - f(x - e)) / (2 * h)  # (f(x + h e_i) - f(x - h e_i)) / 2h
    return grad


# Prova: f(x, y) = x^2 + 3y^2 ha gradiente (2x, 6y) = (3, 3) in (1.5, 0.5)
# Try it: f(x, y) = x^2 + 3y^2 has gradient (2x, 6y) = (3, 3) at (1.5, 0.5)
g = numerical_gradient(lambda p: p[0] ** 2 + 3 * p[1] ** 2, [1.5, 0.5])
print(g)
