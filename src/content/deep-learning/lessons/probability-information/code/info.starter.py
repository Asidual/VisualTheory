import numpy as np


def entropy(p):
    """it: entropia di p in bit: -somma p_i log2 p_i, con la convenzione 0 log 0 = 0.
    en: entropy of p in bits: -sum p_i log2 p_i, with the convention 0 log 0 = 0.

    p: distribuzione (probabilità che sommano a 1) / distribution (probabilities summing to 1)
    """
    p = np.asarray(p, dtype=float)
    # TODO: sum only over the outcomes with p_i > 0 / somma solo sugli esiti con p_i > 0
    return 0.0


def cross_entropy(p, q):
    """it: entropia incrociata H(p, q) in bit: -somma p_i log2 q_i; vale inf se q_i = 0 con p_i > 0.
    en: cross-entropy H(p, q) in bits: -sum p_i log2 q_i; it is inf if q_i = 0 while p_i > 0.

    p: distribuzione vera / true distribution
    q: distribuzione del modello / model distribution
    """
    p = np.asarray(p, dtype=float)
    q = np.asarray(q, dtype=float)
    # TODO: skip the outcomes with p_i = 0; return float("inf") if q_i = 0 where p_i > 0
    #       salta gli esiti con p_i = 0; restituisci float("inf") se q_i = 0 dove p_i > 0
    return 0.0


def kl_divergence(p, q):
    """it: divergenza KL D(p || q) = H(p, q) - H(p), in bit.
    en: KL divergence D(p || q) = H(p, q) - H(p), in bits.
    """
    # TODO: use the two functions above / usa le due funzioni qui sopra
    return 0.0


# Prova: la moneta truccata (0.9, 0.1) / Try it: the biased coin (0.9, 0.1)
coin = [0.9, 0.1]
print("H(P) =", entropy(coin))
print("H(P, Q) =", cross_entropy(coin, [0.5, 0.5]))
print("KL(P || Q) =", kl_divergence(coin, [0.5, 0.5]))
