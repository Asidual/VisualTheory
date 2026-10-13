import numpy as np


def dropout_forward(a, p, rng, training=True):
    """it: dropout "invertito" su un array di attivazioni `a`. Restituisce (out, mask).
    en: "inverted" dropout on an array of activations `a`. Returns (out, mask).

    a:        attivazioni (array NumPy) / activations (NumPy array)
    p:        probabilita' di spegnere ogni unita', 0 <= p < 1 / probability of dropping each unit, 0 <= p < 1
    rng:      generatore NumPy (np.random.default_rng) / NumPy generator (np.random.default_rng)
    training: se False non si spegne nulla / if False nothing is dropped

    mask ha la forma di `a`: 0 per le unita' spente, 1/(1 - p) per quelle accese (in valutazione: tutti 1).
    mask has the shape of `a`: 0 for dropped units, 1/(1 - p) for the ones that stay on (in evaluation: all 1).
    out = a * mask, e `a` non deve essere modificato; out e' sempre un nuovo array.
    out = a * mask, and `a` must not be modified; out is always a new array.
    """
    if not 0 <= p < 1:
        raise ValueError("p must satisfy 0 <= p < 1")
    if not training or p == 0:
        return a.copy(), np.ones_like(a, dtype=float)
    # TODO: draw keep = rng.random(a.shape) >= p, then build mask = keep / (1 - p)
    # TODO: estrai keep = rng.random(a.shape) >= p, poi costruisci mask = keep / (1 - p)
    mask = np.ones_like(a, dtype=float)
    return a * mask, mask


def dropout_backward(dout, mask):
    """it: gradiente rispetto ad `a`, dato il gradiente `dout` rispetto a `out` e la maschera del passo in avanti.
    en: gradient with respect to `a`, given the gradient `dout` with respect to `out` and the forward-pass mask.
    """
    # TODO: out = a * mask, so the gradient with respect to a is dout * mask
    # TODO: out = a * mask, quindi il gradiente rispetto ad a e' dout * mask
    return dout


# Prova / Try it
rng = np.random.default_rng(0)
a = np.array([1.0, 2.0, 0.5, 3.0])
out, mask = dropout_forward(a, 0.5, rng)
print("a   ", a)
print("mask", mask)
print("out ", out)
