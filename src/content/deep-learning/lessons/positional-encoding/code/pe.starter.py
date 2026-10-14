import math


def sinusoidal_pe(pos, d_model, base=10000):
    """it: vettore di posizione sinusoidale (lista di d_model numeri): per ogni coppia k, seno e poi coseno di pos * omega_k.
    en: sinusoidal position vector (list of d_model numbers): for each pair k, sine and then cosine of pos * omega_k.

    pos:     posizione (intero >= 0) / position (integer >= 0)
    d_model: dimensione del vettore, pari / vector size, even
    base:    la base B, di solito 10000 / the base B, usually 10000
    omega_k = base ** (-2 * k / d_model)
    """
    vector = []
    for k in range(d_model // 2):
        # TODO: omega = ... (frequenza della coppia k / frequency of pair k)
        # TODO: aggiungi seno e poi coseno di pos * omega / append the sine and then the cosine of pos * omega
        pass
    return vector


# Prova: d_model = 4, posizioni 0..3 / Try it: d_model = 4, positions 0..3
for m in range(4):
    print(m, [round(x, 4) for x in sinusoidal_pe(m, 4)])
