import math


def rope_rotate(x, m, base=10000):
    """it: RoPE: ruota di m * omega_k ogni coppia (x[2k], x[2k+1]) del vettore x. Restituisce una NUOVA lista, senza modificare x.
    en: RoPE: rotates every pair (x[2k], x[2k+1]) of the vector x by m * omega_k. Returns a NEW list and does not modify x.

    x:    lista di lunghezza pari (query o key) / list of even length (query or key)
    m:    posizione / position
    base: la base B, di solito 10000 / the base B, usually 10000
    omega_k = base ** (-2 * k / d), con d = len(x)
    Rotazione antioraria di phi: (a, b) -> (a cos phi - b sin phi, a sin phi + b cos phi)
    """
    d = len(x)
    out = []
    for k in range(d // 2):
        # TODO: phi = m * omega_k
        # TODO: aggiungi a out le due componenti ruotate della coppia (x[2k], x[2k+1])
        # TODO: append to out the two rotated components of the pair (x[2k], x[2k+1])
        pass
    return out


# Prova: q = (2, 0), k = (1, 1), una sola coppia (omega = 1) / Try it: q = (2, 0), k = (1, 1), a single pair (omega = 1)
q, k = [2.0, 0.0], [1.0, 1.0]
for m, n in [(3, 1), (7, 5)]:
    qr, kr = rope_rotate(q, m), rope_rotate(k, n)
    if len(qr) == 2 and len(kr) == 2:
        print(m, n, round(qr[0] * kr[0] + qr[1] * kr[1], 4))
