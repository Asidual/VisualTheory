import numpy as np


def influence_norms(Whh, states):
    """it: restituisce [||dh_t/dh_1|| per t = 1, ..., T] (T numeri, norma spettrale).
    en: returns [||dh_t/dh_1|| for t = 1, ..., T] (T numbers, spectral norm).

    Whh:    matrice (n_h, n_h) / matrix (n_h, n_h)
    states: la lista [h_0, h_1, ..., h_T] prodotta dalla rete (T + 1 vettori)
            the list [h_0, h_1, ..., h_T] produced by the network (T + 1 vectors)

    Ricorda / Remember: dh_t/dh_1 = J_t J_{t-1} ... J_2, con / with J_s = diag(1 - h_s^2) Whh.
    """
    n = Whh.shape[0]
    P = np.eye(n)  # dh_1/dh_1 = identità / identity
    norms = [1.0]
    for s in range(2, len(states)):
        # TODO: build J_s from h_s = states[s], update P with J_s and append the 2-norm of P
        # TODO: costruisci J_s da h_s = states[s], aggiorna P con J_s e aggiungi la norma 2 di P
        pass
    return np.array(norms)


# Prova: esempio a una unità della teoria / Try it: the one-unit example of the theory
Whh = np.array([[0.8]])
states = [np.array([0.0]), np.array([0.7616]), np.array([0.9231]), np.array([0.6282]), np.array([0.4641])]
print(np.round(influence_norms(Whh, states), 4))
