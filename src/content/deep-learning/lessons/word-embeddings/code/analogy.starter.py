import numpy as np

# Un piccolo spazio 2D / A tiny 2D space
words = ["man", "woman", "king", "queen", "prince", "apple"]
vectors = np.array([
    [2.0, 1.0],    # man
    [2.0, 3.0],    # woman
    [5.0, 2.0],    # king
    [5.2, 3.8],    # queen
    [4.5, 1.5],    # prince
    [-1.0, 3.0],   # apple
])


def cosine_similarity(u, v):
    return float(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v)))


def analogy(a, b, c, words, vectors, lam=1.0):
    """it: la parola più simile (coseno) a vec(a) - lam*vec(b) + lam*vec(c), escluse a, b e c.
    en: the word most similar (cosine) to vec(a) - lam*vec(b) + lam*vec(c), leaving out a, b and c.

    words: lista di parole / list of words;  vectors: array (len(words), d) / array (len(words), d)
    """
    index = {w: i for i, w in enumerate(words)}
    # TODO 1: costruisci il vettore q = a - lam*b + lam*c / build the query vector q = a - lam*b + lam*c
    q = vectors[index[a]]
    best_word, best_score = None, -2.0
    for w in words:
        # TODO 2: salta le parole di partenza a, b, c / skip the input words a, b, c
        score = cosine_similarity(q, vectors[index[w]])
        if score > best_score:
            best_word, best_score = w, score
    return best_word


# Prova / Try it
print(analogy("king", "man", "woman", words, vectors))  # atteso / expected queen
