import numpy as np


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


def neuron_grads(w, x, b):
    """it: derivate di y = sigmoid(w * x + b) rispetto a w e a b, come coppia (dy_dw, dy_db).
    en: derivatives of y = sigmoid(w * x + b) with respect to w and to b, as a pair (dy_dw, dy_db).

    Catena / chain: u = w * x + b, y = sigmoid(u)
    """
    u = w * x + b
    s = sigmoid(u)
    # TODO: outer gear sigma'(u) = s * (1 - s) / ingranaggio esterno
    outer = 0.0
    # TODO: multiply by the inner gears du/dw and du/db / moltiplica per gli ingranaggi interni
    dy_dw = 0.0
    dy_db = 0.0
    return dy_dw, dy_db


# Prova: x = 2, b = -1, w = 1 dà u = 1 e dy/dw ~ 0.3932 / Try it: x = 2, b = -1, w = 1 gives u = 1 and dy/dw ~ 0.3932
print(neuron_grads(1.0, 2.0, -1.0))
