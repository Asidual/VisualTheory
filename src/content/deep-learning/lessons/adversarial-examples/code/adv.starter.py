import numpy as np


def fgsm(x, grad, eps):
    """it: un passo FGSM che SALE lungo la loss: x + eps * segno(grad), poi taglia i pixel a [0, 1].
    en: one FGSM step that goes UP the loss: x + eps * sign(grad), then clip the pixels to [0, 1].

    x:    immagine (array NumPy, pixel in [0, 1]) / image (NumPy array, pixels in [0, 1])
    grad: gradiente della loss rispetto ai pixel / gradient of the loss with respect to the pixels
    eps:  ampiezza massima della modifica di ogni pixel / largest change of every pixel
    """
    x = np.asarray(x, dtype=float)
    grad = np.asarray(grad, dtype=float)
    # TODO: x + eps * segno(grad), poi np.clip in [0, 1] / x + eps * sign(grad), then np.clip to [0, 1]
    return x.copy()


def project_linf(x_adv, x, eps):
    """it: il punto della palla L-infinito di raggio eps attorno a x (l'originale) piu vicino a x_adv,
    poi tagliato a [0, 1].
    en: the point of the L-infinity ball of radius eps around x (the original) closest to x_adv,
    then clipped to [0, 1].
    """
    x_adv = np.asarray(x_adv, dtype=float)
    x = np.asarray(x, dtype=float)
    # TODO: ogni pixel tra x - eps e x + eps, poi tra 0 e 1 / every pixel between x - eps and x + eps, then between 0 and 1
    return x_adv.copy()


# Prova / Try it: il modello logistico della sezione carta e penna / the logistic model of the pen-and-paper section
w = np.array([2.0, -1.5, 1.0])
x = np.array([0.7, 0.2, 0.9])
grad_loss = -w  # per la classe 1 la loss sale muovendosi lungo -w / for class 1 the loss rises along -w
x1 = fgsm(x, grad_loss, 0.3)
print(x1, w @ x1 - 1)  # atteso / expected: [0.4 0.5 0.6], -0.35
