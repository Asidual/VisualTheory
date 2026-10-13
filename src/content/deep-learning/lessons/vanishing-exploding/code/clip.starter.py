import numpy as np


def clip_global_norm(grads, max_norm):
    """it: clipping sulla norma globale. grads è una lista di array NumPy (un gradiente per strato).
    Restituisce (lista di gradienti clippati, norma totale prima del clipping). Non modifica grads.
    en: global-norm clipping. grads is a list of NumPy arrays (one gradient per layer).
    Returns (list of clipped gradients, total norm before clipping). Does not modify grads.
    """
    total = float(np.sqrt(sum(np.sum(g**2) for g in grads)))
    # TODO: factor = min(1, max_norm / total), with factor = 1 when total is 0
    factor = 1.0
    return [g * factor for g in grads], total


# Prova: norme 300 e 400 (totale 500) con soglia 5 / Try it: norms 300 and 400 (total 500) with threshold 5
grads = [np.array([300.0, 0.0]), np.array([0.0, 400.0])]
clipped, total = clip_global_norm(grads, 5.0)
print(total, [float(np.linalg.norm(g)) for g in clipped])
