import numpy as np


def weight_decay_gd(grad_loss, theta0, eta, lam, steps):
    """it: discesa del gradiente con weight decay su J = L + (lam/2)*||theta||^2.
    Restituisce la lista [theta_0, ..., theta_steps] (steps + 1 array NumPy).
    en: gradient descent with weight decay on J = L + (lam/2)*||theta||^2.
    Returns the list [theta_0, ..., theta_steps] (steps + 1 NumPy arrays).

    grad_loss: funzione che dato theta restituisce il gradiente della sola loss L / function returning the gradient of L alone
    theta0:    punto di partenza (non va modificato) / starting point (must not be modified)
    eta:       learning rate
    lam:       forza della penalita L2 / strength of the L2 penalty
    """
    theta = np.array(theta0, dtype=float)
    history = [theta.copy()]
    for _ in range(steps):
        # TODO: theta <- (1 - eta*lam) * theta - eta * grad_loss(theta)
        history.append(theta.copy())
    return history


# Prova: L(theta) = (theta - 3)^2 ha gradiente 2*(theta - 3) / Try it: L(theta) = (theta - 3)^2 has gradient 2*(theta - 3)
path = weight_decay_gd(lambda t: 2 * (t - 3), [2.0], eta=0.1, lam=0.5, steps=3)
for k, t in enumerate(path):
    print(k, t)
