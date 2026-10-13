import numpy as np


def design_matrix(x, knots):
    """it: matrice Phi con una riga per punto x e len(knots) + 1 colonne:
    la prima colonna è tutta di 1 (il bias c), la colonna j + 1 vale ReLU(x - knots[j]).
    en: matrix Phi with one row per point x and len(knots) + 1 columns:
    the first column is all ones (the bias c), column j + 1 is ReLU(x - knots[j]).
    """
    x = np.asarray(x, dtype=float)
    knots = np.asarray(knots, dtype=float)
    phi = np.zeros((len(x), len(knots) + 1))
    # TODO: fill the first column with ones and column j + 1 with max(0, x - knots[j])
    # TODO: riempi la prima colonna di 1 e la colonna j + 1 con max(0, x - knots[j])
    return phi


def fit_relu_net(x, y, knots):
    """it: pesi (c, v) che minimizzano l'errore quadratico di c + sum_j v[j] * ReLU(x - knots[j]) su (x, y).
    v segue l'ordine dei nodi ricevuti. Non modificare gli argomenti.
    en: weights (c, v) minimizing the squared error of c + sum_j v[j] * ReLU(x - knots[j]) on (x, y).
    v follows the order of the knots as given. Do not modify the arguments.
    """
    phi = design_matrix(x, knots)
    # TODO: solve the least-squares problem phi @ w ~ y (hint: np.linalg.lstsq)
    # TODO: risolvi il problema ai minimi quadrati phi @ w ~ y (suggerimento: np.linalg.lstsq)
    w = np.zeros(phi.shape[1])
    return float(w[0]), w[1:]


def predict(x, knots, c, v):
    """it: uscita della rete c + sum_j v[j] * ReLU(x - knots[j]) per ogni x.
    en: network output c + sum_j v[j] * ReLU(x - knots[j]) for every x.
    """
    # TODO: combine the ramps with the weights v and add c / combina le rampe con i pesi v e somma c
    return np.zeros(len(np.asarray(x)))


# Prova: il triangolo con vertici in -1, 0, 1 / Try it: the triangle with corners at -1, 0, 1
xs = np.linspace(-2, 2, 401)
tri = np.maximum(0.0, 1 - np.abs(xs))
c, v = fit_relu_net(xs, tri, [-1, 0, 1])
print(round(c, 6), np.round(v, 6))
