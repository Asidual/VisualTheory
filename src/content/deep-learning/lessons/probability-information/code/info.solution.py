import numpy as np


def entropy(p):
    """it: entropia di p in bit: -somma p_i log2 p_i, con la convenzione 0 log 0 = 0.
    en: entropy of p in bits: -sum p_i log2 p_i, with the convention 0 log 0 = 0.

    p: distribuzione (probabilità che sommano a 1) / distribution (probabilities summing to 1)
    """
    p = np.asarray(p, dtype=float)
    possible = p > 0  # gli esiti impossibili non contribuiscono / impossible outcomes add nothing
    return float(-np.sum(p[possible] * np.log2(p[possible]))) + 0.0


def cross_entropy(p, q):
    """it: entropia incrociata H(p, q) in bit: -somma p_i log2 q_i; vale inf se q_i = 0 con p_i > 0.
    en: cross-entropy H(p, q) in bits: -sum p_i log2 q_i; it is inf if q_i = 0 while p_i > 0.

    p: distribuzione vera / true distribution
    q: distribuzione del modello / model distribution
    """
    p = np.asarray(p, dtype=float)
    q = np.asarray(q, dtype=float)
    possible = p > 0
    if np.any(q[possible] == 0):
        return float("inf")
    return float(-np.sum(p[possible] * np.log2(q[possible]))) + 0.0


def kl_divergence(p, q):
    """it: divergenza KL D(p || q) = H(p, q) - H(p), in bit.
    en: KL divergence D(p || q) = H(p, q) - H(p), in bits.
    """
    return cross_entropy(p, q) - entropy(p)


# Prova: la moneta truccata (0.9, 0.1) / Try it: the biased coin (0.9, 0.1)
coin = [0.9, 0.1]
print("H(P) =", entropy(coin))
print("H(P, Q) =", cross_entropy(coin, [0.5, 0.5]))
print("KL(P || Q) =", kl_divergence(coin, [0.5, 0.5]))
