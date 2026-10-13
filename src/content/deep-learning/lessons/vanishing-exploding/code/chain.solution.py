import numpy as np


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


def backward_chain(w, z, delta_last):
    """it: errore delta^(l) di ogni strato in una catena di L sigmoidi a un neurone per strato.
    w = [w^(2), ..., w^(L)] (L-1 pesi), z = [z^(1), ..., z^(L-1)] (pre-attivazioni degli strati nascosti),
    delta_last = delta^(L). Restituisce [delta^(1), ..., delta^(L)] (L valori).
    en: error delta^(l) of every layer in a chain of L one-neuron sigmoid layers.
    w = [w^(2), ..., w^(L)] (L-1 weights), z = [z^(1), ..., z^(L-1)] (pre-activations of the hidden layers),
    delta_last = delta^(L). Returns [delta^(1), ..., delta^(L)] (L values).
    """
    L = len(w) + 1
    delta = [0.0] * L
    delta[L - 1] = delta_last
    for l in range(L - 2, -1, -1):
        s = sigmoid(z[l])
        dphi = s * (1.0 - s)  # sigma'(z) = sigma(z) * (1 - sigma(z))
        delta[l] = dphi * w[l] * delta[l + 1]  # delta^(l) = sigma'(z^(l)) * w^(l+1) * delta^(l+1)
    return delta


# Prova: tre pesi 2, -3, 4 con z = 0 ovunque (sigma' = 0.25) / Try it: weights 2, -3, 4 with z = 0 everywhere (sigma' = 0.25)
print(backward_chain([2.0, -3.0, 4.0], [0.0, 0.0, 0.0], 1.0))

# Prova: dieci strati con peso 1 / Try it: ten layers with weight 1
d = backward_chain([1.0] * 9, [0.0] * 9, 1.0)
print(d[0], 0.25**9)
