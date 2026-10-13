import numpy as np


def normalize(x, axis, gamma=1.0, beta=0.0, eps=1e-5):
    """it: normalizza x lungo l'asse dato: (x - media) / sqrt(varianza + eps), poi gamma * . + beta.
    asse 0 = BatchNorm (una colonna alla volta), asse 1 = LayerNorm (una riga alla volta).
    en: normalizes x along the given axis: (x - mean) / sqrt(variance + eps), then gamma * . + beta.
    axis 0 = BatchNorm (one column at a time), axis 1 = LayerNorm (one row at a time).

    x:     matrice (B, d), un esempio per riga / matrix (B, d), one example per row
    gamma: scala, scalare o vettore di d valori / scale, scalar or vector of d values
    beta:  spostamento, scalare o vettore di d valori / shift, scalar or vector of d values
    """
    x = np.asarray(x, dtype=float)
    mean = x.mean(axis=axis, keepdims=True)
    var = x.var(axis=axis, keepdims=True)  # fattore 1/n (ddof=0) / factor 1/n (ddof=0)
    x_hat = (x - mean) / np.sqrt(var + eps)
    return gamma * x_hat + beta


# Prova: [2, 4, 6, 8] come quattro esempi di una sola feature (BatchNorm)
# Try it: [2, 4, 6, 8] as four examples of a single feature (BatchNorm)
batch = np.array([[2.0], [4.0], [6.0], [8.0]])
print(normalize(batch, axis=0).round(3).ravel())
