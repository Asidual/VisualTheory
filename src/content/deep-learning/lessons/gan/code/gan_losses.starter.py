import numpy as np

EPS = 1e-12


def _clip(d):
    """it: tiene le probabilità in [EPS, 1 - EPS] per non calcolare ln(0).
    en: keeps probabilities in [EPS, 1 - EPS] so that ln(0) is never computed."""
    return np.clip(np.asarray(d, dtype=float), EPS, 1.0 - EPS)


def discriminator_loss(d_real, d_fake):
    """it: L_D = -(media di ln D(x) + media di ln(1 - D(G(z)))).
    en: L_D = -(mean of ln D(x) + mean of ln(1 - D(G(z)))).

    d_real: D sui dati reali / D on real data;  d_fake: D sui campioni generati / D on generated samples
    """
    d_real = _clip(d_real)
    d_fake = _clip(d_fake)
    # TODO 1: restituisci la perdita (un numero), attenzione al segno e a quale etichetta va dove
    #         return the loss (one number), mind the sign and which label goes where
    return 0.0


def generator_loss_nonsat(d_fake):
    """it: perdita non saturante del generatore, -media di ln D(G(z)).
    en: non-saturating generator loss, -mean of ln D(G(z))."""
    d_fake = _clip(d_fake)
    # TODO 2
    return 0.0


def generator_loss_sat(d_fake):
    """it: perdita saturante (minimax) del generatore, media di ln(1 - D(G(z))).
    en: saturating (minimax) generator loss, mean of ln(1 - D(G(z)))."""
    d_fake = _clip(d_fake)
    # TODO 3
    return 0.0


def generator_logit_grad(d_fake, saturating):
    """it: derivata della perdita del generatore rispetto al logit s di ogni campione
    (compresa la media sul batch): -(1 - D)/m se non saturante, -D/m se saturante.
    en: derivative of the generator loss with respect to the logit s of each sample
    (including the batch mean): -(1 - D)/m if non-saturating, -D/m if saturating."""
    d_fake = np.asarray(d_fake, dtype=float)
    # TODO 4: restituisci un array con un valore per campione / return an array with one value per sample
    return np.zeros_like(d_fake)


# Prova: il batch del testo / Try it: the batch of the lesson
d_real = [0.9, 0.6]
d_fake = [0.3, 0.1]
print("L_D     =", discriminator_loss(d_real, d_fake))
print("L_G ns  =", generator_loss_nonsat(d_fake))
print("L_G sat =", generator_loss_sat(d_fake))
print("grad ns =", generator_logit_grad(d_fake, saturating=False))
print("grad sat=", generator_logit_grad(d_fake, saturating=True))
