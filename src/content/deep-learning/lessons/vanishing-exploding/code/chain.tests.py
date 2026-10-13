import numpy as np


def test_length_and_seed():
    """it: restituisce L valori e l'ultimo è delta^(L)
    en: returns L values and the last one is delta^(L)"""
    delta = backward_chain([1.0, 1.0, 1.0], [0.0, 0.0, 0.0], 0.8)
    assert len(delta) == 4, (
        f"it: con 3 pesi servono 4 valori (L = 4), ne ho trovati {len(delta)}\n"
        f"en: with 3 weights we need 4 values (L = 4), got {len(delta)}"
    )
    assert np.isclose(delta[-1], 0.8), (
        f"it: l'ultimo valore deve essere delta_last = 0.8, invece è {delta[-1]}\n"
        f"en: the last value must be delta_last = 0.8, got {delta[-1]}"
    )


def test_worked_example():
    """it: pesi 2, -3, 4 con z = 0: delta = [-0.375, -0.75, 1, 1]
    en: weights 2, -3, 4 with z = 0: delta = [-0.375, -0.75, 1, 1]"""
    delta = backward_chain([2.0, -3.0, 4.0], [0.0, 0.0, 0.0], 1.0)
    assert np.allclose(delta, [-0.375, -0.75, 1.0, 1.0]), (
        f"it: atteso [-0.375, -0.75, 1, 1] (ogni fattore è 0.25 * peso), ottenuto {delta}\n"
        f"en: expected [-0.375, -0.75, 1, 1] (each factor is 0.25 * weight), got {delta}"
    )


def test_vanishing_with_depth():
    """it: con dieci strati, pesi 1 e z = 0 il segnale al primo strato è 0.25^9
    en: with ten layers, weights 1 and z = 0 the signal at the first layer is 0.25^9"""
    delta = backward_chain([1.0] * 9, [0.0] * 9, 1.0)
    assert np.isclose(delta[0], 0.25**9, rtol=1e-9), (
        f"it: atteso 0.25^9 = {0.25**9:.3e}, ottenuto {delta[0]:.3e}\n"
        f"en: expected 0.25^9 = {0.25**9:.3e}, got {delta[0]:.3e}"
    )


def test_uses_the_preactivation():
    """it: sigma'(z) dipende da z: per z = 2 vale circa 0.105, non 0.25
    en: sigma'(z) depends on z: for z = 2 it is about 0.105, not 0.25"""
    delta = backward_chain([1.0], [2.0], 1.0)
    assert np.isclose(delta[0], 0.104993585, rtol=1e-6), (
        f"it: atteso sigma'(2) = 0.105, ottenuto {delta[0]}\n"
        f"en: expected sigma'(2) = 0.105, got {delta[0]}"
    )


def test_bound_for_small_weights():
    """it: se |w| <= 1 allora |delta^(1)| <= (1/4)^(L-1) * |delta^(L)|
    en: if |w| <= 1 then |delta^(1)| <= (1/4)^(L-1) * |delta^(L)|"""
    w = [0.9, -1.0, 0.5, 1.0, -0.7, 0.3]
    z = [0.5, -1.5, 3.0, 0.0, 2.0, -0.2]
    delta = backward_chain(w, z, 2.0)
    bound = 0.25 ** len(w) * 2.0
    assert abs(delta[0]) <= bound + 1e-15, (
        f"it: |delta^(1)| = {abs(delta[0]):.3e} supera il limite {bound:.3e}: controlla i fattori\n"
        f"en: |delta^(1)| = {abs(delta[0]):.3e} exceeds the bound {bound:.3e}: check the factors"
    )
