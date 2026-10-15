import numpy as np


def absmax_quantize(values, bits):
    """it: quantizzazione simmetrica con valore assoluto massimo. Restituisce (interi, scala).
    en: symmetric absolute-maximum quantization. Returns (integers, scale).

    values: vettore di numeri reali / vector of real numbers
    bits:   numero di bit b / number of bits b
    Se tutti i valori sono 0 usa la scala 1.0 / If all the values are 0 use the scale 1.0
    """
    x = np.asarray(values, dtype=float)
    qmax = 2 ** (bits - 1) - 1  # 127 for 8 bits, 7 for 4 bits
    biggest = np.max(np.abs(x)) if x.size else 0.0
    scale = float(biggest / qmax) if biggest > 0 else 1.0
    ints = np.clip(np.round(x / scale), -qmax, qmax).astype(int)
    return ints, scale


def dequantize(ints, scale):
    """it: valori ricostruiti = scala * interi. en: reconstructed values = scale * integers."""
    return np.asarray(ints, dtype=float) * scale


# Prova / Try it
q, s = absmax_quantize([0.31, -1.2, 0.07, 0.9], 8)
print(q, s)
print(dequantize(q, s))
