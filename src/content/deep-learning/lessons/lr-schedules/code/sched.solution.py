import numpy as np


def cosine_warmup(total, eta_max, eta_min, warmup):
    """it: restituisce l'array [eta_0, ..., eta_{total-1}] di uno schedule con warmup lineare e poi coseno.
    en: returns the array [eta_0, ..., eta_{total-1}] of a schedule with linear warmup and then cosine.

    total:   numero totale di passi T / total number of steps T
    eta_max: learning rate di picco / peak learning rate
    eta_min: learning rate finale del coseno / final learning rate of the cosine
    warmup:  numero di passi di warmup W (anche 0) / number of warmup steps W (can be 0)
    """
    etas = np.zeros(total)
    for t in range(total):
        if t < warmup:
            etas[t] = eta_max * (t + 1) / warmup  # warmup lineare / linear warmup
        else:
            s = t - warmup  # passi dalla fine del warmup / steps since the end of the warmup
            horizon = total - warmup  # T' = T - W
            etas[t] = eta_min + 0.5 * (eta_max - eta_min) * (1 + np.cos(np.pi * s / horizon))
    return etas


# Prova: eta_max = 0.1, eta_min = 0, W = 4, T = 24 / Try it: eta_max = 0.1, eta_min = 0, W = 4, T = 24
etas = cosine_warmup(24, 0.1, 0.0, 4)
for t in (0, 3, 4, 9, 14, 19, 23):
    print(t, round(float(etas[t]), 4))
