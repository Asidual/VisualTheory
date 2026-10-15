import numpy as np


def info_nce(sims, pos, tau):
    """it: loss InfoNCE di una riga di somiglianze `sims`, con il positivo all'indice `pos` e temperatura `tau`.
    en: InfoNCE loss of one row of similarities `sims`, with the positive at index `pos` and temperature `tau`.
    """
    logits = np.asarray(sims, dtype=float)
    # TODO: divide the similarities by tau, then return ln(sum(exp(logits))) - logits[pos],
    #       computed with the log-sum-exp trick (subtract the maximum first).
    # TODO: dividi le somiglianze per tau, poi restituisci ln(somma(exp(logits))) - logits[pos],
    #       calcolato col trucco del massimo (sottrai prima il massimo).
    return 0.0


def clip_loss(sim_matrix, tau):
    """it: loss simmetrica di CLIP; righe = immagini, colonne = testi, la diagonale sono le coppie vere.
    en: symmetric CLIP loss; rows = images, columns = texts, the diagonal holds the true pairs.
    """
    s = np.asarray(sim_matrix, dtype=float)
    # TODO: average info_nce over the rows (positive on the diagonal), do the same over the columns,
    #       and return the mean of the two numbers.
    # TODO: fai la media di info_nce sulle righe (positivo sulla diagonale), lo stesso sulle colonne,
    #       e restituisci la media dei due numeri.
    return 0.0


def nt_xent(z, tau):
    """it: NT-Xent su 2N viste; il positivo della vista i è la vista (i + N) mod 2N. Niente auto-similarità al denominatore.
    en: NT-Xent over 2N views; the positive of view i is view (i + N) mod 2N. No self-similarity in the denominator.
    """
    z = np.asarray(z, dtype=float)
    # TODO: normalize the rows to length 1, build s = z @ z.T, and for every view i apply info_nce
    #       to its row WITHOUT the entry k = i; return the mean over the 2N views.
    # TODO: normalizza le righe a lunghezza 1, costruisci s = z @ z.T e per ogni vista i applica info_nce
    #       alla sua riga SENZA l'elemento k = i; restituisci la media sulle 2N viste.
    return 0.0


# Prova: la riga dell'esempio della lezione / Try it: the row of the lesson's example
row = [0.8, 0.6, -0.2]
for tau in (1.0, 0.1):
    print("tau", tau, "loss", round(info_nce(row, 0, tau), 4))
