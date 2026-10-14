import math


def alpha_bar(betas):
    """it: lista [abar_1, ..., abar_T] (prodotto cumulato di 1 - beta). Gia' scritta per te.
    en: list [abar_1, ..., abar_T] (running product of 1 - beta). Already written for you."""
    result = []
    product = 1.0
    for beta in betas:
        product *= 1.0 - beta
        result.append(product)
    return result


def ddpm_step(x_t, eps_pred, betas, t, noise):
    """it: un passo inverso di DDPM, da x_t a x_{t-1}, dato il rumore predetto eps_pred.
    en: one reverse DDPM step, from x_t to x_{t-1}, given the predicted noise eps_pred.

    media:     mu = (x_t - beta_t / sqrt(1 - abar_t) * eps_pred) / sqrt(alpha_t)
    varianza:  sigma_t^2 = beta_t * (1 - abar_{t-1}) / (1 - abar_t), con abar_0 = 1
    risultato: mu + sigma_t * noise     (noise e' un numero N(0, 1) gia' estratto)
    t va da 1 a T. / t goes from 1 to T.
    """
    abar = alpha_bar(betas)
    abar_t = abar[t - 1]
    abar_prev = abar[t - 2] if t >= 2 else 1.0
    beta_t = betas[t - 1]
    alpha_t = 1.0 - beta_t
    # TODO: compute the mean mu and the std sigma_t, then return mu + sigma_t * noise
    # TODO: calcola la media mu e la deviazione standard sigma_t, poi restituisci mu + sigma_t * noise
    return x_t


# Prova: x_3 = 0.7156 con rumore -1 e predizione perfetta / Try it: x_3 = 0.7156 with noise -1 and a perfect prediction
betas = [0.1, 0.2, 0.3]
print(ddpm_step(0.7155865, -1.0, betas, 3, 0.0))
print(ddpm_step(0.7155865, -1.0, betas, 3, 1.0))
