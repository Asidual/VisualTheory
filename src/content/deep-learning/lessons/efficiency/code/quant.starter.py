import numpy as np


def absmax_quantize(values, bits):
    """it: quantizzazione simmetrica con valore assoluto massimo. Restituisce (interi, scala).
    en: symmetric absolute-maximum quantization. Returns (integers, scale).

    values: vettore di numeri reali / vector of real numbers
    bits:   numero di bit b / number of bits b
    Se tutti i valori sono 0 usa la scala 1.0 / If all the values are 0 use the scale 1.0
    """
    x = np.asarray(values, dtype=float)
    # TODO: qmax = largest integer (symmetric range: -qmax ... qmax) / intero massimo (intervallo simmetrico)
    # TODO: scale = max |x| / qmax
    # TODO: ints = round(x / scale), kept inside -qmax ... qmax
    return np.zeros(len(x), dtype=int), 1.0


def dequantize(ints, scale):
    """it: valori ricostruiti = scala * interi. en: reconstructed values = scale * integers."""
    return np.asarray(ints, dtype=float) * scale


# Prova / Try it
q, s = absmax_quantize([0.31, -1.2, 0.07, 0.9], 8)
print(q, s)
print(dequantize(q, s))
