import numpy as np


def log_sum_exp(v):
    """Stable ln(sum(exp(v))): subtract the maximum before exponentiating."""
    v = np.asarray(v, dtype=float)
    m = np.max(v)
    return m + np.log(np.sum(np.exp(v - m)))


def info_nce(sims, pos, tau):
    """it: loss InfoNCE di una riga di somiglianze `sims`, con il positivo all'indice `pos` e temperatura `tau`.
    en: InfoNCE loss of one row of similarities `sims`, with the positive at index `pos` and temperature `tau`.
    """
    logits = np.asarray(sims, dtype=float) / tau
    return float(log_sum_exp(logits) - logits[pos])


def clip_loss(sim_matrix, tau):
    """it: loss simmetrica di CLIP; righe = immagini, colonne = testi, la diagonale sono le coppie vere.
    en: symmetric CLIP loss; rows = images, columns = texts, the diagonal holds the true pairs.
    """
    s = np.asarray(sim_matrix, dtype=float)
    n = s.shape[0]
    rows = np.mean([info_nce(s[i, :], i, tau) for i in range(n)])
    cols = np.mean([info_nce(s[:, j], j, tau) for j in range(n)])
    return float((rows + cols) / 2)


def nt_xent(z, tau):
    """it: NT-Xent su 2N viste; il positivo della vista i è la vista (i + N) mod 2N. Niente auto-similarità al denominatore.
    en: NT-Xent over 2N views; the positive of view i is view (i + N) mod 2N. No self-similarity in the denominator.
    """
    z = np.asarray(z, dtype=float)
    z = z / np.linalg.norm(z, axis=1, keepdims=True)
    m = z.shape[0]
    n = m // 2
    s = z @ z.T
    total = 0.0
    for i in range(m):
        pos = (i + n) % m
        others = [k for k in range(m) if k != i]
        total += info_nce(s[i, others], others.index(pos), tau)
    return total / m


# Prova: la riga dell'esempio della lezione / Try it: the row of the lesson's example
row = [0.8, 0.6, -0.2]
for tau in (1.0, 0.1):
    print("tau", tau, "loss", round(info_nce(row, 0, tau), 4))
