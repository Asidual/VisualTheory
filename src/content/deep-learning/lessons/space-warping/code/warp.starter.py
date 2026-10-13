import numpy as np


def affine(P, W, b):
    """it: applica x -> W x + b a ogni punto; P ha un punto per riga, forma (N, 2).
    en: applies x -> W x + b to every point; P has one point per row, shape (N, 2)."""
    return P  # TODO: return P @ W.T + b  (points are rows / i punti sono righe)


def warp_stages(P, layers, activation=np.tanh):
    """it: restituisce la lista degli stadi [P0, Z1, H1, Z2, H2, ...]: l'ingresso, poi per ogni strato (W, b)
    la parte lineare Z = affine(H, W, b) e l'attivazione H = activation(Z). In totale 2 * len(layers) + 1 array (N, 2).
    en: returns the list of stages [P0, Z1, H1, Z2, H2, ...]: the input, then for every layer (W, b) the linear part
    Z = affine(H, W, b) and the activation H = activation(Z). In total 2 * len(layers) + 1 arrays (N, 2)."""
    stages = [np.asarray(P, dtype=float)]
    for W, b in layers:
        # TODO: append the linear stage Z, then the activation stage H / aggiungi lo stadio lineare Z, poi l'attivazione H
        pass
    return stages


def logit(P, layers, w, c, activation=np.tanh):
    """it: logit finale w . h + c calcolato sull'ultimo stadio. en: final logit w . h + c computed on the last stage."""
    return warp_stages(P, layers, activation)[-1] @ w + c


# Prova: la rete 2-2-1 fatta a mano della lezione / Try it: the hand-made 2-2-1 network of the lesson
layers = [(np.array([[2.0, -2.0], [-2.0, 2.0]]), np.array([-1.2, -1.2]))]
w, c = np.array([1.0, 1.0]), 1.0
centers = np.array([[0.6, -0.6], [-0.6, 0.6], [0.6, 0.6], [-0.6, -0.6]])
stages = warp_stages(centers, layers)
print("numero di stadi / number of stages:", len(stages), "(atteso / expected 3)")
print("ultimo stadio / last stage:\n", np.round(stages[-1], 3))
print("logit:", np.round(logit(centers, layers, w, c), 3), " classi attese / expected classes: 1 1 0 0")
