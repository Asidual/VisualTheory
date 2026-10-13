import numpy as np


def relu(z):
    return np.maximum(0.0, z)


def softmax_rows(z):
    z = z - np.max(z, axis=-1, keepdims=True)
    e = np.exp(z)
    return e / np.sum(e, axis=-1, keepdims=True)


def count_params(sizes):
    """it: numero di parametri di una rete con strati [n0, n1, ..., nL]: per ogni strato n_l * n_{l-1} pesi + n_l bias.
    en: number of parameters of a network with layers [n0, n1, ..., nL]: for each layer n_l * n_{l-1} weights + n_l biases."""
    total = 0
    for l in range(1, len(sizes)):
        pass  # TODO: add the parameters of layer l to total / somma i parametri dello strato l a total
    return total


def mlp_forward(X, weights, biases, softmax_output=False):
    """it: passaggio in avanti di un MLP con ReLU negli strati nascosti, per un batch con gli esempi sulle RIGHE.
    en: forward pass of an MLP with ReLU in the hidden layers, for a batch with the examples on the ROWS.

    X:        array (B, n0)
    weights:  lista di matrici W con forma (n_l, n_{l-1}) / list of matrices W with shape (n_l, n_{l-1})
    biases:   lista di vettori b con forma (n_l,) / list of vectors b with shape (n_l,)
    Restituisce / returns: array (B, n_L); nell'ultimo strato nessuna attivazione, o softmax per riga se softmax_output
    / in the last layer no activation, or a row-wise softmax if softmax_output.
    """
    A = np.asarray(X, dtype=float)
    last = len(weights) - 1
    for l, (W, b) in enumerate(zip(weights, biases)):
        Z = np.zeros((A.shape[0], W.shape[0]))  # TODO: Z = A @ W.T + b  (shape (B, n_l))
        if l < last:
            A = Z  # TODO: apply the ReLU / applica la ReLU
        else:
            A = Z  # TODO: softmax_rows(Z) if softmax_output, otherwise Z / altrimenti Z
    return A


# Prova: la rete XOR della lezione / Try it: the XOR network of the lesson
W1 = np.array([[1.0, 1.0], [1.0, 1.0]])
b1 = np.array([0.0, -1.0])
W2 = np.array([[1.0, -2.0]])
b2 = np.array([0.0])
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
print("XOR:", mlp_forward(X, [W1, W2], [b1, b2]).ravel())
print("parametri / parameters:", count_params([2, 2, 1]), count_params([784, 128, 10]))
