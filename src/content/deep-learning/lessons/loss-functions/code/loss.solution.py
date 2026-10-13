import numpy as np


def softmax(z):
    """it: trasforma i logit z in probabilità che sommano a 1 (versione stabile).
    en: turns the logits z into probabilities that sum to 1 (stable version).

    z: array NumPy dei logit / NumPy array of logits
    """
    z = np.asarray(z, dtype=float)
    e = np.exp(z - z.max())  # sottrarre il massimo non cambia il risultato / subtracting the max changes nothing
    return e / e.sum()


def cross_entropy(z, c):
    """it: perdita -ln p_c, scritta come ln(sum exp(z)) - z_c per restare stabile.
    en: loss -ln p_c, written as ln(sum exp(z)) - z_c to stay stable.

    z: logit / logits;  c: indice della classe vera / index of the true class
    """
    z = np.asarray(z, dtype=float)
    m = z.max()
    return m + np.log(np.sum(np.exp(z - m))) - z[c]


def cross_entropy_grad(z, c):
    """it: gradiente della perdita rispetto ai logit: p - onehot(c).
    en: gradient of the loss with respect to the logits: p - onehot(c).
    """
    g = softmax(z)
    g[c] -= 1.0
    return g


# Prova: tre logit, la classe vera è la prima / Try it: three logits, the true class is the first
z = [2.0, 1.0, 0.0]
print("softmax      :", softmax(z))
print("cross-entropy:", cross_entropy(z, 0))
print("gradient     :", cross_entropy_grad(z, 0))
