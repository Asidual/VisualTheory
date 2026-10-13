import numpy as np


def update_running(run_mean, run_var, x, alpha):
    """it: aggiorna le statistiche correnti della BatchNorm con un mini-batch x di forma (B, d), B >= 2.
    nuovo = (1 - alpha) * vecchio + alpha * statistica del batch; la varianza del batch è quella con 1/(B-1).
    Restituisce (nuova_media, nuova_varianza) senza modificare gli argomenti.
    en: updates BatchNorm's running statistics with a mini-batch x of shape (B, d), B >= 2.
    new = (1 - alpha) * old + alpha * batch statistic; the batch variance is the one with 1/(B-1).
    Returns (new_mean, new_variance) without modifying the arguments.

    run_mean, run_var: vettori di d valori / vectors of d values
    """
    x = np.asarray(x, dtype=float)
    batch_mean = x.mean(axis=0)
    batch_var = x.var(axis=0, ddof=1)  # corretta, come fa PyTorch per le statistiche correnti / unbiased, as PyTorch does
    # TODO: combine the old values and the batch statistics with weights (1 - alpha) and alpha
    # TODO: combina i valori vecchi e le statistiche del batch con pesi (1 - alpha) e alpha
    new_mean = run_mean
    new_var = run_var
    return new_mean, new_var


# Prova: un batch con la feature [2, 4, 6, 8], partendo da media 0 e varianza 1
# Try it: a batch with the feature [2, 4, 6, 8], starting from mean 0 and variance 1
mean, var = update_running(np.array([0.0]), np.array([1.0]), np.array([[2.0], [4.0], [6.0], [8.0]]), 0.1)
print(mean, var)
