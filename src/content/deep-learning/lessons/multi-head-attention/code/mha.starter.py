import numpy as np


def softmax_rows(S):
    """it: softmax su ogni riga (sottrae il massimo per la stabilità numerica).
    en: softmax over each row (subtracts the maximum for numerical stability)."""
    S = S - S.max(axis=-1, keepdims=True)
    E = np.exp(S)
    return E / E.sum(axis=-1, keepdims=True)


def multi_head_attention(X, WQ, WK, WV, WO, h):
    """it: attenzione a più teste. Restituisce (output, weights).
    en: multi-head attention. Returns (output, weights).

    X:  array (n, d_model), un token per riga / one token per row
    WQ, WK, WV, WO: array (d_model, d_model)
    h:  numero di teste, deve dividere d_model / number of heads, must divide d_model
    output:  array (n, d_model)
    weights: array (h, n, n), una matrice di pesi per testa / one weight matrix per head
    """
    X = np.asarray(X, dtype=float)
    n, d_model = X.shape
    if d_model % h != 0:
        raise ValueError(f"h = {h} must divide d_model = {d_model}")
    d_k = d_model // h

    Q = X @ WQ  # (n, d_model)
    K = X @ WK
    V = X @ WV

    # TODO 1: taglia Q, K, V in h blocchi di d_k colonne, in forma (h, n, d_k)
    #         (la testa m prende le colonne m*d_k ... (m+1)*d_k)
    # TODO 1: split Q, K, V into h blocks of d_k columns, shaped (h, n, d_k)
    #         (head m takes columns m*d_k ... (m+1)*d_k)
    # TODO 2: per ogni testa: punteggi Q K^T / sqrt(d_k), softmax per righe, poi pesi @ V
    # TODO 2: for each head: scores Q K^T / sqrt(d_k), row-wise softmax, then weights @ V
    # TODO 3: affianca le uscite delle teste in (n, d_model) e moltiplica per WO
    # TODO 3: place the head outputs side by side as (n, d_model) and multiply by WO
    weights = np.zeros((h, n, n))
    output = np.zeros((n, d_model))
    return output, weights


# Prova: 2 token, d_model = 4, h = 2 (l'esempio a carta e penna) / Try it: 2 tokens, d_model = 4, h = 2 (the pen-and-paper example)
X = np.array([[1.0, 0.0, 2.0, 0.0], [0.0, 1.0, 0.0, 2.0]])
I = np.eye(4)
out, w = multi_head_attention(X, I, I, I, I, 2)
print(np.round(w, 3))
print(np.round(out, 3))
