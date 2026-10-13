import numpy as np


def soft_threshold(c, t):
    """it: soglia morbida S(c, t) = segno(c) * max(|c| - t, 0), elemento per elemento.
    en: soft-thresholding S(c, t) = sign(c) * max(|c| - t, 0), element by element.

    c: numero o array NumPy / number or NumPy array
    t: soglia, t >= 0 / threshold, t >= 0
    """
    # TODO: restituisci un nuovo valore, senza modificare c / return a new value, without modifying c
    return c


def lasso_cd(C, b, lam, sweeps=200):
    """it: lasso per discesa a coordinate. Minimizza (1/2) th^T C th - b^T th + lam * ||th||_1
    con C = X^T X / N, che ha uni sulla diagonale (feature standardizzate), e b = X^T y / N.
    Ogni sweep aggiorna th_j <- S(b_j - sum_{k != j} C[j, k] th_k, lam) per j = 0, 1, ...,
    usando subito i valori appena aggiornati. Parte da th = 0 e restituisce th.
    en: lasso by coordinate descent. Minimizes (1/2) th^T C th - b^T th + lam * ||th||_1
    with C = X^T X / N having ones on the diagonal (standardized features) and b = X^T y / N.
    Each sweep updates th_j <- S(b_j - sum_{k != j} C[j, k] th_k, lam) for j = 0, 1, ...,
    immediately using the freshly updated values. Starts from th = 0 and returns th.
    """
    C = np.asarray(C, dtype=float)
    b = np.asarray(b, dtype=float)
    th = np.zeros(len(b))
    for _ in range(sweeps):
        for j in range(len(b)):
            # TODO: c = b_j meno il contributo degli altri pesi / c = b_j minus the contribution of the other weights
            pass
    return th


# Prova: pesi dei minimi quadrati (1.95, 1.10), feature non correlate (C = I), lam = 1
# Try it: least-squares weights (1.95, 1.10), uncorrelated features (C = I), lam = 1
print(soft_threshold(np.array([1.95, 1.10, -0.4]), 1.0))
print(lasso_cd(np.eye(2), [1.95, 1.10], 1.0))
