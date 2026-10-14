import numpy as np


def pool2d(x, q, mode):
    """it: pooling q x q con passo q su una matrice 2D x (finestre che non si sovrappongono).
    mode = "max" restituisce il massimo di ogni finestra, mode = "avg" la media; altro valore: ValueError.
    Se H o W non sono multipli di q, le righe e colonne in eccesso vengono ignorate. Non modificare x.
    en: q x q pooling with stride q on a 2D matrix x (non-overlapping windows).
    mode = "max" returns the maximum of each window, mode = "avg" the mean; any other value: ValueError.
    If H or W is not a multiple of q, the extra rows and columns are ignored. Do not modify x.

    Ritorna / returns: matrice di forma (H // q, W // q) / matrix of shape (H // q, W // q)
    """
    x = np.asarray(x, dtype=float)
    H, W = x.shape
    out = np.zeros((H // q, W // q))
    for i in range(H // q):
        for j in range(W // q):
            window = x[i * q:(i + 1) * q, j * q:(j + 1) * q]
            if mode == "max":
                out[i, j] = window.max()
            elif mode == "avg":
                out[i, j] = window.mean()
            else:
                raise ValueError("mode must be 'max' or 'avg'")
    return out


# Prova: la mappa 4x4 della lezione / Try it: the 4x4 map from the lesson
A = np.array([[1, 3, 2, 0], [4, 2, 1, 1], [0, 1, 5, 2], [2, 0, 3, 4]])
print(pool2d(A, 2, "max"))
print(pool2d(A, 2, "avg"))
