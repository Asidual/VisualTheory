import numpy as np


def normalized_adjacency(edges, n):
    """it: restituisce A_hat = D~^(-1/2) (A + I) D~^(-1/2), matrice n x n, per un grafo NON orientato.
    `edges` è una lista di coppie (u, v), ognuna scritta UNA sola volta; i nodi sono 0 ... n-1.
    en: returns A_hat = D~^(-1/2) (A + I) D~^(-1/2), an n x n matrix, for an UNDIRECTED graph.
    `edges` is a list of pairs (u, v), each written ONCE; nodes are 0 ... n-1.
    """
    A = np.zeros((n, n))
    for u, v in edges:
        pass  # TODO: metti 1 in A[u, v] e anche in A[v, u] / set A[u, v] and also A[v, u] to 1
    # TODO: aggiungi i self-loop (A + I) / add the self-loops (A + I)
    # TODO: calcola i gradi e normalizza in modo simmetrico / compute the degrees and normalize symmetrically
    return A


def gcn_layer(H, A_hat, W):
    """it: uno strato GCN, ReLU(A_hat @ H @ W). H è n x d_in, W è d_in x d_out.
    en: one GCN layer, ReLU(A_hat @ H @ W). H is n x d_in, W is d_in x d_out.
    """
    # TODO: A_hat @ H @ W, poi ReLU / A_hat @ H @ W, then ReLU
    return H


# Prova: un cammino di 3 nodi, 0 - 1 - 2 / Try it: a path of 3 nodes, 0 - 1 - 2
A_hat = normalized_adjacency([(0, 1), (1, 2)], 3)
print(np.round(A_hat, 3))
print(np.round(gcn_layer(np.array([[1.0], [2.0], [3.0]]), A_hat, np.array([[1.0]])), 3))
