import numpy as np


def residual_grad(x0, weights, beta):
    """it: propaga x0 attraverso B blocchi residui z_l = z_{l-1} + beta * W_l tanh(z_{l-1}) e restituisce
    (zs, grad): la lista [z_0, ..., z_B] e il gradiente di s = somma(z_B) rispetto a x0.
    en: pushes x0 through B residual blocks z_l = z_{l-1} + beta * W_l tanh(z_{l-1}) and returns
    (zs, grad): the list [z_0, ..., z_B] and the gradient of s = sum(z_B) with respect to x0.

    x0:      ingresso, array di forma (n,) / input, array of shape (n,)
    weights: lista di B matrici (n, n) / list of B matrices (n, n)
    beta:    scala del ramo / scale of the branch
    """
    z = np.array(x0, dtype=float)
    zs = [z.copy()]
    for W in weights:
        z = z + beta * (W @ np.tanh(z))  # z_l = z_{l-1} + beta W_l tanh(z_{l-1})
        zs.append(z.copy())

    delta = np.ones_like(zs[-1])  # ds/dz_B
    for l in range(len(weights), 0, -1):
        W = weights[l - 1]
        # TODO: delta_{l-1} = delta_l + beta (W_l^T delta_l) * tanh'(z_{l-1})
        #       aggiorna delta dallo strato l allo strato l-1 / update delta from layer l to layer l-1
        pass
    return zs, delta


# Prova: un blocco, un solo neurone / Try it: one block, one neuron
zs, grad = residual_grad([0.5], [np.array([[1.0]])], beta=0.3)
print(zs)
print(grad)
