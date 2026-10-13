import numpy as np


def dot(u, v):
    """it: prodotto scalare di due vettori (già scritto per te).
    en: dot product of two vectors (already written for you)."""
    return float(np.sum(np.asarray(u, dtype=float) * np.asarray(v, dtype=float)))


def cosine_similarity(u, v):
    """it: coseno dell'angolo tra u e v = (u . v) / (|u| |v|). Se u o v è il vettore nullo restituisci 0.0.
    en: cosine of the angle between u and v = (u . v) / (|u| |v|). If u or v is the zero vector return 0.0.
    """
    denominator = np.sqrt(dot(u, u)) * np.sqrt(dot(v, v))
    if denominator == 0:
        return 0.0
    return dot(u, v) / denominator


def project(b, a):
    """it: proiezione vettoriale di b su a = ((a . b) / (a . a)) * a. Se a è nullo restituisci un vettore di zeri.
    en: vector projection of b onto a = ((a . b) / (a . a)) * a. If a is the zero vector return a vector of zeros.
    """
    a = np.asarray(a, dtype=float)
    squared_norm = dot(a, a)
    if squared_norm == 0:
        return np.zeros_like(a)
    return (dot(a, b) / squared_norm) * a


# Prova: a = (2, 1), b = (1, 3) / Try it: a = (2, 1), b = (1, 3)
a = np.array([2.0, 1.0])
b = np.array([1.0, 3.0])
print("a . b =", dot(a, b))
print("cos =", cosine_similarity(a, b))
print("proj =", project(b, a))
