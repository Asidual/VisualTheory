import numpy as np


def test_discriminator_loss_value():
    """it: con D(x) = [0.9, 0.6] e D(G(z)) = [0.3, 0.1] la perdita di D vale 0.5391
    en: with D(x) = [0.9, 0.6] and D(G(z)) = [0.3, 0.1] the D loss is 0.5391"""
    value = discriminator_loss([0.9, 0.6], [0.3, 0.1])
    assert np.isclose(value, 0.5391108, atol=1e-6), (
        f"it: atteso 0.5391 (= -(media ln 0.9, ln 0.6 + media ln 0.7, ln 0.9)), ottenuto {value}\n"
        f"en: expected 0.5391 (= -(mean of ln 0.9, ln 0.6 + mean of ln 0.7, ln 0.9)), got {value}"
    )


def test_discriminator_loss_labels_not_swapped():
    """it: se D riconosce bene reali e generati la perdita è piccola, se li scambia è grande
    en: if D recognizes real and generated data the loss is small, if it swaps them it is large"""
    good = discriminator_loss([0.99, 0.98], [0.01, 0.02])
    bad = discriminator_loss([0.01, 0.02], [0.99, 0.98])
    assert 0.0 < good < 0.05, (
        f"it: un D quasi perfetto deve avere perdita positiva e piccola, ottenuto {good}\n"
        f"en: an almost perfect D must have a small positive loss, got {good}"
    )
    assert bad > 4.0, (
        f"it: un D che scambia le etichette deve avere perdita grande (>4), ottenuto {bad}: controlla quale etichetta va a d_real\n"
        f"en: a D that swaps the labels must have a large loss (>4), got {bad}: check which label goes with d_real"
    )


def test_discriminator_loss_at_ignorance():
    """it: con D = 1/2 ovunque la perdita di D vale ln 4 = 1.3863
    en: with D = 1/2 everywhere the D loss is ln 4 = 1.3863"""
    value = discriminator_loss([0.5, 0.5, 0.5], [0.5, 0.5, 0.5])
    assert np.isclose(value, np.log(4.0), atol=1e-9), (
        f"it: atteso ln 4 = {np.log(4.0):.4f}, ottenuto {value}\n"
        f"en: expected ln 4 = {np.log(4.0):.4f}, got {value}"
    )


def test_generator_losses_values_and_signs():
    """it: con D(G(z)) = [0.3, 0.1]: non saturante 1.7533 (positiva), saturante -0.2310 (negativa)
    en: with D(G(z)) = [0.3, 0.1]: non-saturating 1.7533 (positive), saturating -0.2310 (negative)"""
    ns = generator_loss_nonsat([0.3, 0.1])
    sat = generator_loss_sat([0.3, 0.1])
    assert np.isclose(ns, 1.7532789, atol=1e-6), (
        f"it: perdita non saturante attesa 1.7533 (= -media di ln 0.3 e ln 0.1), ottenuta {ns}\n"
        f"en: expected non-saturating loss 1.7533 (= -mean of ln 0.3 and ln 0.1), got {ns}"
    )
    assert np.isclose(sat, -0.2310177, atol=1e-6), (
        f"it: perdita saturante attesa -0.2310 (= media di ln 0.7 e ln 0.9), ottenuta {sat}\n"
        f"en: expected saturating loss -0.2310 (= mean of ln 0.7 and ln 0.9), got {sat}"
    )


def test_generator_losses_at_ignorance():
    """it: con D = 1/2 la non saturante vale ln 2 e la saturante -ln 2
    en: with D = 1/2 the non-saturating loss is ln 2 and the saturating one is -ln 2"""
    ns = generator_loss_nonsat([0.5, 0.5])
    sat = generator_loss_sat([0.5, 0.5])
    assert np.isclose(ns, np.log(2.0), atol=1e-9) and np.isclose(sat, -np.log(2.0), atol=1e-9), (
        f"it: attesi ln 2 = 0.6931 e -ln 2 = -0.6931, ottenuti {ns} e {sat}\n"
        f"en: expected ln 2 = 0.6931 and -ln 2 = -0.6931, got {ns} and {sat}"
    )


def test_losses_stay_finite_at_the_extremes():
    """it: con D = 0 o 1 le perdite restano finite (nessun ln(0))
    en: with D = 0 or 1 the losses stay finite (no ln(0))"""
    values = [
        discriminator_loss([1.0], [0.0]),
        discriminator_loss([0.0], [1.0]),
        generator_loss_nonsat([0.0]),
        generator_loss_sat([1.0]),
    ]
    assert all(np.isfinite(v) for v in values), (
        f"it: con probabilità 0 o 1 hai ottenuto {values}: usa le probabilità già limitate da _clip\n"
        f"en: with probabilities 0 or 1 you got {values}: use the probabilities already limited by _clip"
    )
    assert values[2] > 20.0, (
        f"it: -ln(1e-12) = 27.6 per D(G(z)) = 0, ottenuto {values[2]}\n"
        f"en: -ln(1e-12) = 27.6 for D(G(z)) = 0, got {values[2]}"
    )


def test_logit_gradients_and_the_vanishing_one():
    """it: i gradienti rispetto al logit sono -(1-D)/m e -D/m; per D(G(z)) = 0.01 il saturante è 99 volte più piccolo
    en: the gradients with respect to the logit are -(1-D)/m and -D/m; for D(G(z)) = 0.01 the saturating one is 99 times smaller"""
    d = [0.01, 0.5, 0.99]
    ns = np.asarray(generator_logit_grad(d, saturating=False), dtype=float)
    sat = np.asarray(generator_logit_grad(d, saturating=True), dtype=float)
    assert ns.shape == (3,) and sat.shape == (3,), (
        f"it: serve un valore per campione, ottenuti shape {ns.shape} e {sat.shape}\n"
        f"en: one value per sample is needed, got shapes {ns.shape} and {sat.shape}"
    )
    assert np.allclose(ns, [-0.99 / 3, -0.5 / 3, -0.01 / 3], atol=1e-9), (
        f"it: non saturante attesa [-0.33, -0.1667, -0.00333], ottenuta {ns}\n"
        f"en: expected non-saturating [-0.33, -0.1667, -0.00333], got {ns}"
    )
    assert np.allclose(sat, [-0.01 / 3, -0.5 / 3, -0.99 / 3], atol=1e-9), (
        f"it: saturante attesa [-0.00333, -0.1667, -0.33], ottenuta {sat}\n"
        f"en: expected saturating [-0.00333, -0.1667, -0.33], got {sat}"
    )
    assert np.isclose(ns[0] / sat[0], 99.0, atol=1e-6), (
        f"it: per D = 0.01 il rapporto deve essere (1-D)/D = 99, ottenuto {ns[0] / sat[0]}\n"
        f"en: for D = 0.01 the ratio must be (1-D)/D = 99, got {ns[0] / sat[0]}"
    )
