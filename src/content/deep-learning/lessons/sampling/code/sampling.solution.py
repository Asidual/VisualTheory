import numpy as np


def softmax(x):
    """it: softmax stabile (sottrae il massimo prima di exp).
    en: stable softmax (subtracts the maximum before exp)."""
    x = np.asarray(x, dtype=float)
    e = np.exp(x - x.max())
    return e / e.sum()


def next_token_probs(logits, temperature=1.0, top_k=None, top_p=None):
    """it: distribuzione finale sul vocabolario dopo temperatura, top-k e top-p (in quest'ordine).
    en: final distribution over the vocabulary after temperature, top-k and top-p (in this order).

    logits:      array (N,) di punteggi grezzi / array (N,) of raw scores
    temperature: T >= 0; T = 0 significa greedy (argmax) / T = 0 means greedy (argmax)
    top_k:       tiene solo i k token più probabili (None = spento) / keep only the k most likely tokens (None = off)
    top_p:       tiene il più piccolo insieme di token con probabilità cumulata >= top_p (None = spento)
                 / keep the smallest set of tokens with cumulative probability >= top_p (None = off)
    Restituisce un array (N,) che somma a 1 / Returns an array (N,) that sums to 1.
    """
    logits = np.asarray(logits, dtype=float)

    if temperature == 0:  # limite T -> 0: tutta la probabilità sul massimo / limit T -> 0: all the mass on the maximum
        probs = np.zeros_like(logits)
        probs[np.argmax(logits)] = 1.0
        return probs

    probs = softmax(logits / temperature)  # 1) temperatura / temperature
    order = np.argsort(-probs, kind="stable")  # indici dal più al meno probabile / indices from most to least likely

    if top_k is not None:  # 2) top-k
        keep = np.zeros(len(probs), dtype=bool)
        keep[order[:top_k]] = True
        probs = np.where(keep, probs, 0.0)
        probs = probs / probs.sum()  # rinormalizza / renormalize

    if top_p is not None:  # 3) top-p (nucleo / nucleus)
        cumulative = np.cumsum(probs[order])
        n_keep = int(np.searchsorted(cumulative, top_p - 1e-12)) + 1  # primo indice con cumulata >= top_p
        n_keep = min(n_keep, len(probs))
        keep = np.zeros(len(probs), dtype=bool)
        keep[order[:n_keep]] = True
        probs = np.where(keep, probs, 0.0)
        probs = probs / probs.sum()  # rinormalizza / renormalize

    return probs


# Prova: logit (3, 2, 1, 0) / Try it: logits (3, 2, 1, 0)
z = [3.0, 2.0, 1.0, 0.0]
print(np.round(next_token_probs(z), 4))
print(np.round(next_token_probs(z, temperature=0.5), 4))
print(np.round(next_token_probs(z, top_p=0.8), 4))
