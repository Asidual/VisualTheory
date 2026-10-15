import math


def log_normal(z):
    """it: ln N(z; 0, 1). Gia' scritta per te.
    en: ln N(z; 0, 1). Already written for you."""
    return -0.5 * z * z - 0.5 * math.log(2.0 * math.pi)


def flow_log_prob(x, layers):
    """it: ln p_x(x) di un flow 1D. layers = [(a_1, b_1), ..., (a_L, b_L)]: z_0 ~ N(0, 1), z_l = a_l * z_(l-1) + b_l e x = z_L.
    Si risale da x a z_0 invertendo gli strati dall'ultimo al primo; ln p_x(x) = ln p_z(z_0) - somma di ln|a_l|.
    en: ln p_x(x) of a 1D flow. layers = [(a_1, b_1), ..., (a_L, b_L)]: z_0 ~ N(0, 1), z_l = a_l * z_(l-1) + b_l and x = z_L.
    Go back from x to z_0 by inverting the layers from the last to the first; ln p_x(x) = ln p_z(z_0) - sum of ln|a_l|.
    """
    z = x
    log_det = 0.0
    for a, b in reversed(layers):
        z = (z - b) / a
        log_det += math.log(abs(a))
    return log_normal(z) - log_det


# Prova / Try it
print(flow_log_prob(0.0, [(2.0, 0.0)]))
print(flow_log_prob(0.0, [(2.0, 1.0), (0.5, -1.0)]))
