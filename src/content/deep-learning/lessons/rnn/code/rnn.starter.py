import numpy as np


def rnn_forward(Whh, Wxh, b, xs, h0=None):
    """it: restituisce la lista degli stati [h_0, h_1, ..., h_T] (T + 1 array NumPy).
    en: returns the list of states [h_0, h_1, ..., h_T] (T + 1 NumPy arrays).

    Whh: matrice (n_h, n_h), da stato a stato / matrix (n_h, n_h), state to state
    Wxh: matrice (n_h, n_x), da ingresso a stato / matrix (n_h, n_x), input to state
    b:   vettore (n_h,) / vector (n_h,)
    xs:  sequenza di ingressi, forma (T, n_x) / input sequence, shape (T, n_x)
    h0:  stato iniziale (n_h,); se None, tutti zeri / initial state (n_h,); zeros if None
    """
    h = np.zeros(Whh.shape[0]) if h0 is None else np.array(h0, dtype=float)
    states = [h.copy()]
    for x in xs:
        # TODO: update h with h_t = tanh(Whh h_{t-1} + Wxh x_t + b)
        # TODO: aggiorna h con h_t = tanh(Whh h_{t-1} + Wxh x_t + b)
        states.append(h.copy())
    return states


# Prova a due unità / Two-unit example (stessi numeri dell'esercizio a carta e penna)
Whh = np.array([[0.5, -0.5], [0.25, 0.75]])
Wxh = np.array([[1.0], [-1.0]])
b = np.zeros(2)
xs = np.array([[1.0], [0.5]])
for t, h in enumerate(rnn_forward(Whh, Wxh, b, xs)):
    print(t, np.round(h, 4))
