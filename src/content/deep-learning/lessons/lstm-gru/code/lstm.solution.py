import numpy as np


def sigmoid(a):
    return 1.0 / (1.0 + np.exp(-a))


def lstm_step(x, h_prev, c_prev, W, b):
    """it: un passo di una cella LSTM. Restituisce la coppia (h, c) del passo t.
    en: one step of an LSTM cell. Returns the pair (h, c) of step t.

    x:      ingresso x_t, array di d componenti / input x_t, array of d components
    h_prev: stato nascosto h_{t-1}, array di m componenti / hidden state h_{t-1}, array of m components
    c_prev: stato di cella c_{t-1}, array di m componenti / cell state c_{t-1}, array of m components
    W:      matrice (4m, m + d); le righe sono in ordine / matrix (4m, m + d); the rows are in order:
            oblio f, ingresso i, uscita o, candidato c~ / forget f, input i, output o, candidate c~
    b:      bias, array di 4m componenti, nello stesso ordine / bias, 4m components, in the same order
    """
    m = len(h_prev)
    u = np.concatenate([h_prev, x])  # [h_{t-1}, x_t]
    a = W @ u + b  # le quattro pre-attivazioni insieme / the four pre-activations together
    f = sigmoid(a[0:m])
    i = sigmoid(a[m:2 * m])
    o = sigmoid(a[2 * m:3 * m])
    c_tilde = np.tanh(a[3 * m:4 * m])
    c = f * c_prev + i * c_tilde  # conserva + scrivi / keep + write
    h = o * np.tanh(c)  # la parte visibile della memoria / the visible part of the memory
    return h, c


# Prova: l'esempio svolto a mano nella lezione (m = d = 1) / Try it: the worked example of the lesson (m = d = 1)
W = np.array([[1.0, 2.0], [0.5, 1.0], [0.5, 0.5], [1.0, 1.0]])
b = np.array([-0.5, 0.0, 0.0, -0.5])
h, c = lstm_step(np.array([1.0]), np.array([0.5]), np.array([0.8]), W, b)
print("h =", h, " c =", c)  # atteso / expected: h = 0.5847, c = 1.2966
