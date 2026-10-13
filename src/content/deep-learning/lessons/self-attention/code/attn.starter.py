import numpy as np


def attention(Q, K, V):
    """it: attenzione scalata a prodotto scalare. Restituisce (output, weights).
    en: scaled dot-product attention. Returns (output, weights).

    Q: array (n, d_k), una query per riga / one query per row
    K: array (m, d_k), una chiave per riga / one key per row
    V: array (m, d_v), un valore per riga / one value per row
    output:  array (n, d_v)
    weights: array (n, m), ogni riga somma a 1 / each row sums to 1
    """
    Q = np.asarray(Q, dtype=float)
    K = np.asarray(K, dtype=float)
    V = np.asarray(V, dtype=float)
    d_k = Q.shape[-1]
    scores = Q @ K.T  # TODO: dividi per sqrt(d_k) / divide by sqrt(d_k)
    # TODO: softmax su ogni riga (sottrai prima il massimo della riga, per la stabilità)
    # TODO: softmax over each row (subtract the row maximum first, for numerical stability)
    weights = scores
    output = weights @ V
    return output, weights


# Prova: 3 token con d = 2 / Try it: 3 tokens with d = 2
X = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
V = np.array([[1.0, 0.0], [0.0, 2.0], [2.0, 2.0]])
out, w = attention(X, X, V)
print(np.round(w, 3))
print(np.round(out, 3))
