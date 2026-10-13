import numpy as np


def iterations_per_epoch(n, batch_size):
    """it: numero di iterazioni (aggiornamenti) in un'epoca con n esempi e batch di dimensione batch_size.
    en: number of iterations (updates) in one epoch with n examples and batches of size batch_size.
    """
    # TODO: round up, the last batch may be smaller / arrotonda per eccesso, l'ultimo batch può essere più piccolo
    return n // batch_size


def sgd_epoch(w, b, x, y, order, batch_size, lr):
    """it: un'epoca di mini-batch SGD per y ~ w*x + b con errore quadratico; restituisce (w, b).
    en: one epoch of mini-batch SGD for y ~ w*x + b with squared error; returns (w, b).

    x, y:       array NumPy dei dati / NumPy arrays with the data
    order:      permutazione degli indici 0..n-1 (l'ordine di visita) / permutation of the indices 0..n-1 (visiting order)
    batch_size: esempi per batch; l'ultimo batch può essere più piccolo / examples per batch; the last batch may be smaller
    lr:         learning rate (eta)
    """
    n = len(x)
    for start in range(0, n, batch_size):
        idx = order[start:start + batch_size]
        # TODO 1: residuals r = w*x[idx] + b - y[idx] / errori sul batch
        # TODO 2: g_w = mean(2*r*x[idx]), g_b = mean(2*r) / gradiente stimato sul batch
        # TODO 3: update w and b against the gradient / aggiorna w e b contro il gradiente
        pass
    return w, b


# Prova / Try it: 4 punti, un solo batch = discesa del gradiente a batch intero
x = np.array([-1.0, 0.0, 1.0, 2.0])
y = np.array([-1.0, 1.0, 1.0, 4.0])
print(iterations_per_epoch(10000, 64))
print(sgd_epoch(0.0, 0.0, x, y, np.array([0, 1, 2, 3]), 4, 0.1))
