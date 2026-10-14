import math


def alpha_bar(betas):
    """it: restituisce la lista [abar_1, ..., abar_T], con abar_t = prodotto di (1 - beta_s) per s = 1..t.
    en: returns the list [abar_1, ..., abar_T], with abar_t = product of (1 - beta_s) for s = 1..t.

    betas: lista [beta_1, ..., beta_T] / list [beta_1, ..., beta_T]
    """
    result = []
    product = 1.0
    for beta in betas:
        product *= 1.0 - beta  # abar_t = abar_{t-1} * alpha_t
        result.append(product)
    return result


def forward_sample(x0, eps, betas, t):
    """it: x_t = sqrt(abar_t) * x0 + sqrt(1 - abar_t) * eps, con t da 1 a T (il primo passo e' t = 1).
    en: x_t = sqrt(abar_t) * x0 + sqrt(1 - abar_t) * eps, with t from 1 to T (the first step is t = 1).

    x0:   il dato (un numero) / the data point (a number)
    eps:  il rumore gaussiano standard fissato / the fixed standard Gaussian noise
    betas: lista [beta_1, ..., beta_T] / list [beta_1, ..., beta_T]
    """
    abar_t = alpha_bar(betas)[t - 1]
    return math.sqrt(abar_t) * x0 + math.sqrt(1.0 - abar_t) * eps


# Prova: beta = (0.1, 0.2, 0.3) / Try it: beta = (0.1, 0.2, 0.3)
betas = [0.1, 0.2, 0.3]
print(alpha_bar(betas))
for t in (1, 2, 3):
    print(t, forward_sample(2.0, -1.0, betas, t))
