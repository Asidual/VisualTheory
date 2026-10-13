import numpy as np


def design_matrix(x, knots):
    """it: matrice Phi con una riga per punto x e len(knots) + 1 colonne:
    la prima colonna è tutta di 1 (il bias c), la colonna j + 1 vale ReLU(x - knots[j]).
    en: matrix Phi with one row per point x and len(knots) + 1 columns:
    the first column is all ones (the bias c), column j + 1 is ReLU(x - knots[j]).
    """
    x = np.asarray(x, dtype=float)
    knots = np.asarray(knots, dtype=float)
    ramps = np.maximum(0.0, x[:, None] - knots[None, :])
    return np.hstack([np.ones((len(x), 1)), ramps])


def fit_relu_net(x, y, knots):
    """it: pesi (c, v) che minimizzano l'errore quadratico di c + sum_j v[j] * ReLU(x - knots[j]) su (x, y).
    v segue l'ordine dei nodi ricevuti. Non modificare gli argomenti.
    en: weights (c, v) minimizing the squared error of c + sum_j v[j] * ReLU(x - knots[j]) on (x, y).
    v follows the order of the knots as given. Do not modify the arguments.
    """
    phi = design_matrix(x, knots)
    w, *_ = np.linalg.lstsq(phi, np.asarray(y, dtype=float), rcond=None)
    return float(w[0]), w[1:]


def predict(x, knots, c, v):
    """it: uscita della rete c + sum_j v[j] * ReLU(x - knots[j]) per ogni x.
    en: network output c + sum_j v[j] * ReLU(x - knots[j]) for every x.
    """
    phi = design_matrix(x, knots)
    return c + phi[:, 1:] @ np.asarray(v, dtype=float)


# Prova: il triangolo con vertici in -1, 0, 1 / Try it: the triangle with corners at -1, 0, 1
xs = np.linspace(-2, 2, 401)
tri = np.maximum(0.0, 1 - np.abs(xs))
c, v = fit_relu_net(xs, tri, [-1, 0, 1])
print(round(c, 6), np.round(v, 6))
