import math


def reparameterize(mu, sigma, eps):
    """it: restituisce la lista z con z[i] = mu[i] + sigma[i] * eps[i] (trucco della riparametrizzazione).
    en: returns the list z with z[i] = mu[i] + sigma[i] * eps[i] (the reparameterization trick).

    mu, sigma, eps: liste di float della stessa lunghezza / lists of floats of the same length
    """
    return [m + s * e for m, s, e in zip(mu, sigma, eps)]


def kl_gaussian(mu, sigma):
    """it: KL tra N(mu, sigma^2) (varianze diagonali) e N(0, I), in nat, sommata sulle dimensioni.
    en: KL between N(mu, sigma^2) (diagonal variances) and N(0, I), in nats, summed over the dimensions.

    mu, sigma: liste di float con sigma[i] > 0 / lists of floats with sigma[i] > 0
    """
    total = 0.0
    for m, s in zip(mu, sigma):
        total += 0.5 * (m * m + s * s - 1.0 - math.log(s * s))
    return total


# Prova / Try it: mu = 1, sigma = 0.5 -> KL = 0.818
print(reparameterize([0.5], [0.8], [1.5]))
print(kl_gaussian([1.0], [0.5]))
