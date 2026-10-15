import numpy as np


def toy_reconstruct(W, b, x):
    """it: toy model della superposition: restituisce x' = ReLU(W^T W x + b).
    en: toy model of superposition: returns x' = ReLU(W^T W x + b).

    W: matrice (d, F), una colonna per feature / matrix (d, F), one column per feature
    b: bias (F,)
    x: feature (F,)
    """
    h = W @ x                       # spazio nascosto / hidden space, shape (d,)
    return np.maximum(W.T @ h + b, 0.0)  # torna alle F feature, bias, ReLU / back to F features, bias, ReLU


def sae_loss(x, W_enc, b_enc, W_dec, b_dec, lam):
    """it: loss di un autoencoder sparso su UN vettore x (nel testo h). Convenzione:
    media sulle componenti per l'errore, somma sui latenti per la penalità.
    en: loss of a sparse autoencoder on ONE vector x (h in the text). Convention:
    mean over the components for the error, sum over the latents for the penalty.

        f     = ReLU(W_enc x + b_enc)
        x_hat = W_dec f + b_dec
        loss  = mean((x - x_hat)^2) + lam * sum(|f|)

    x: (d,)   W_enc: (k, d)   b_enc: (k,)   W_dec: (d, k)   b_dec: (d,)   lam: float
    Restituisce un numero (float) / returns a number (float).
    """
    f = np.maximum(W_enc @ x + b_enc, 0.0)
    x_hat = W_dec @ f + b_dec
    recon = np.mean((x - x_hat) ** 2)   # media sulle d componenti / mean over the d components
    penalty = lam * np.sum(np.abs(f))   # somma sui k latenti / sum over the k latents
    return float(recon + penalty)


# Prova: la matrice 2x3 della lezione / Try it: the 2x3 matrix of the lesson
W = np.array([[1.0, 0.0, 0.6], [0.0, 1.0, 0.8]])
print(toy_reconstruct(W, np.array([-0.5, -0.5, 0.0]), np.array([0.0, 0.0, 1.0])))  # [0.1 0.3 1. ]

x = np.array([1.0, 0.5])
W_enc = np.array([[1.0, 0.0], [0.0, 1.0], [0.6, 0.8]])
b_enc = np.array([-0.2, -0.2, -0.5])
print(sae_loss(x, W_enc, b_enc, W, np.zeros(2), 0.1))  # 0.185
