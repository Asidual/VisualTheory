import numpy as np


def sigmoid(z):
    """it: sigmoide 1 / (1 + e^-z), valida per numeri e per array NumPy.
    en: sigmoid 1 / (1 + e^-z), valid for numbers and NumPy arrays."""
    z = np.asarray(z, dtype=float)
    return 1.0 / (1.0 + np.exp(-z))


def sigmoid_prime(z):
    """it: derivata della sigmoide, sigma(z) * (1 - sigma(z)).
    en: derivative of the sigmoid, sigma(z) * (1 - sigma(z))."""
    s = sigmoid(z)
    return s * (1.0 - s)


def leaky_relu(z, alpha=0.01):
    """it: Leaky ReLU, z se z > 0, altrimenti alpha * z.
    en: Leaky ReLU, z if z > 0, otherwise alpha * z."""
    z = np.asarray(z, dtype=float)
    return np.where(z > 0, z, alpha * z)


def softmax(z, T=1.0):
    """it: softmax con temperatura lungo l'ultimo asse: e^(z_i/T) / somma_j e^(z_j/T). Sottrai il massimo per evitare overflow.
    en: softmax with temperature along the last axis: e^(z_i/T) / sum_j e^(z_j/T). Subtract the maximum to avoid overflow."""
    z = np.asarray(z, dtype=float) / T
    z = z - np.max(z, axis=-1, keepdims=True)
    e = np.exp(z)
    return e / np.sum(e, axis=-1, keepdims=True)


# Prova / Try it
print("sigmoid(0) =", sigmoid(0.0), "  sigmoid'(0) =", sigmoid_prime(0.0))
print("leaky_relu([-3, 2]) =", leaky_relu([-3.0, 2.0]))
print("softmax([2, 1, 0]) =", softmax([2.0, 1.0, 0.0]))
print("softmax([2, 1, 0], T=0.25) =", softmax([2.0, 1.0, 0.0], T=0.25))
