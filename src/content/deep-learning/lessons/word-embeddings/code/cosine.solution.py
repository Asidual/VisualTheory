import numpy as np


def cosine_similarity(u, v):
    """it: restituisce cos(angolo tra u e v) = u.v / (|u| |v|); 0.0 se uno dei due è il vettore nullo.
    en: returns cos(angle between u and v) = u.v / (|u| |v|); 0.0 if either is the zero vector.

    u, v: liste o array NumPy della stessa lunghezza / lists or NumPy arrays of the same length
    """
    u = np.asarray(u, dtype=float)
    v = np.asarray(v, dtype=float)
    denominator = np.linalg.norm(u) * np.linalg.norm(v)
    if denominator == 0:
        return 0.0
    return float(np.dot(u, v) / denominator)


# Prova: (3, 4) e (4, 3) formano un angolo di circa 16 gradi / Try it: (3, 4) and (4, 3) form an angle of about 16 degrees
print(cosine_similarity([3, 4], [4, 3]))  # atteso / expected 0.96
print(cosine_similarity([1, 0], [0, 1]))  # atteso / expected 0.0
