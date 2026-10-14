import numpy as np


def causal_attention(X, Wq, Wk, Wv):
    """it: attenzione di una testa con maschera causale. Restituisce (O, A):
    O (n, d_v) sono gli output e A (n, n) i pesi, con A[i, j] = 0 per j > i.
    en: single-head attention with the causal mask. Returns (O, A):
    O (n, d_v) are the outputs and A (n, n) the weights, with A[i, j] = 0 for j > i.

    X: (n, d) un token per riga / one token per row;  Wq, Wk: (d, d_k);  Wv: (d, d_v)
    """
    Q = X @ Wq
    K = X @ Wk
    V = X @ Wv
    d_k = Q.shape[1]
    S = Q @ K.T / np.sqrt(d_k)

    n = S.shape[0]
    # TODO: put -inf on the scores with j > i / metti -inf sui punteggi con j > i
    # TODO: softmax of every row (subtract the row maximum first) / softmax di ogni riga (togli prima il massimo)
    A = np.zeros((n, n))
    return A @ V, A


# Prova: 3 token / Try it: 3 tokens
X = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
I = np.eye(2)
O, A = causal_attention(X, I, I, I)
print(np.round(A, 3))
