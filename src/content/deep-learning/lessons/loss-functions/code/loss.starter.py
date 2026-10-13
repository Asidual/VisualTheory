import numpy as np


def softmax(z):
    """it: trasforma i logit z in probabilità che sommano a 1 (versione stabile).
    en: turns the logits z into probabilities that sum to 1 (stable version).

    z: array NumPy dei logit / NumPy array of logits
    """
    z = np.asarray(z, dtype=float)
    # TODO 1: sottrai il massimo di z, esponenzia, poi dividi per la somma
    #         subtract the max of z, exponentiate, then divide by the sum
    return z


def cross_entropy(z, c):
    """it: perdita -ln p_c, scritta come ln(sum exp(z)) - z_c per restare stabile.
    en: loss -ln p_c, written as ln(sum exp(z)) - z_c to stay stable.

    z: logit / logits;  c: indice della classe vera / index of the true class
    """
    z = np.asarray(z, dtype=float)
    # TODO 2: ln(sum exp(z)) = m + ln(sum exp(z - m)) con m = max(z); poi sottrai z[c]
    #         ln(sum exp(z)) = m + ln(sum exp(z - m)) with m = max(z); then subtract z[c]
    return 0.0


def cross_entropy_grad(z, c):
    """it: gradiente della perdita rispetto ai logit: p - onehot(c).
    en: gradient of the loss with respect to the logits: p - onehot(c).
    """
    # TODO 3: parti dalle probabilità e togli 1 alla componente c
    #         start from the probabilities and subtract 1 from component c
    return np.zeros(len(z))


# Prova: tre logit, la classe vera è la prima / Try it: three logits, the true class is the first
z = [2.0, 1.0, 0.0]
print("softmax      :", softmax(z))
print("cross-entropy:", cross_entropy(z, 0))
print("gradient     :", cross_entropy_grad(z, 0))
