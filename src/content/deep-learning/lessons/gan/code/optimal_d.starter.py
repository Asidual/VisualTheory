import numpy as np


def optimal_discriminator(p_data, p_g):
    """it: D*(x) = p_data / (p_data + p_g); dove entrambe sono 0 restituisci 0.5.
    en: D*(x) = p_data / (p_data + p_g); where both are 0 return 0.5.

    p_data, p_g: array con le probabilità di ogni esito / arrays with the probability of each outcome
    """
    p_data = np.asarray(p_data, dtype=float)
    p_g = np.asarray(p_g, dtype=float)
    # TODO 1: restituisci un array con D* per ogni esito / return an array with D* for each outcome
    return np.full_like(p_data, 0.5)


def game_value(p_data, p_g, d):
    """it: V(D, G) = somma p_data ln D + somma p_g ln(1 - D) (in nat; i termini con probabilità 0 valgono 0).
    en: V(D, G) = sum p_data ln D + sum p_g ln(1 - D) (in nats; terms with probability 0 count as 0).
    """
    p_data = np.asarray(p_data, dtype=float)
    p_g = np.asarray(p_g, dtype=float)
    d = np.asarray(d, dtype=float)
    # TODO 2: restituisci V come numero / return V as one number
    return 0.0


# Prova: l'esempio a tre esiti del testo / Try it: the three-outcome example of the lesson
p_data = [0.5, 0.3, 0.2]
p_g = [0.2, 0.3, 0.5]
d_star = optimal_discriminator(p_data, p_g)
print("D*      =", d_star)
print("V(D*,G) =", game_value(p_data, p_g, d_star))
print("V(1/2,G)=", game_value(p_data, p_g, [0.5, 0.5, 0.5]))
