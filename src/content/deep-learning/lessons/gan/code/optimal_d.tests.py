import numpy as np


def test_optimal_discriminator_values():
    """it: per p_data = (0.5, 0.3, 0.2) e p_g = (0.2, 0.3, 0.5) si ha D* = (0.714, 0.5, 0.286)
    en: for p_data = (0.5, 0.3, 0.2) and p_g = (0.2, 0.3, 0.5) we get D* = (0.714, 0.5, 0.286)"""
    d = np.asarray(optimal_discriminator([0.5, 0.3, 0.2], [0.2, 0.3, 0.5]), dtype=float)
    assert d.shape == (3,), (
        f"it: serve un valore per esito, ottenuta shape {d.shape}\n"
        f"en: one value per outcome is needed, got shape {d.shape}"
    )
    assert np.allclose(d, [5 / 7, 0.5, 2 / 7], atol=1e-9), (
        f"it: atteso [0.714, 0.5, 0.286] = p_data/(p_data+p_g), ottenuto {d}: i dati stanno al numeratore\n"
        f"en: expected [0.714, 0.5, 0.286] = p_data/(p_data+p_g), got {d}: the data go in the numerator"
    )


def test_optimal_discriminator_edge_cases():
    """it: D* vale 1 dove p_g = 0, 0 dove p_data = 0, 1/2 dove le due coincidono e dove sono entrambe nulle
    en: D* is 1 where p_g = 0, 0 where p_data = 0, 1/2 where they coincide and where both vanish"""
    d = np.asarray(optimal_discriminator([0.4, 0.0, 0.3, 0.0], [0.0, 0.5, 0.3, 0.0]), dtype=float)
    assert np.all(np.isfinite(d)), (
        f"it: con probabilità nulle hai ottenuto {d}: gestisci la divisione 0/0\n"
        f"en: with zero probabilities you got {d}: handle the 0/0 division"
    )
    assert np.allclose(d, [1.0, 0.0, 0.5, 0.5]), (
        f"it: atteso [1, 0, 0.5, 0.5], ottenuto {d}\n"
        f"en: expected [1, 0, 0.5, 0.5], got {d}"
    )


def test_equal_distributions_give_one_half_and_minus_ln4():
    """it: se p_g = p_data allora D* = 1/2 ovunque e V = -ln 4 = -1.3863
    en: if p_g = p_data then D* = 1/2 everywhere and V = -ln 4 = -1.3863"""
    p = [0.1, 0.2, 0.3, 0.4]
    d = np.asarray(optimal_discriminator(p, p), dtype=float)
    assert np.allclose(d, 0.5), (
        f"it: con p_g = p_data atteso 0.5 ovunque, ottenuto {d}\n"
        f"en: with p_g = p_data expected 0.5 everywhere, got {d}"
    )
    v = game_value(p, p, d)
    assert np.isclose(v, -np.log(4.0), atol=1e-9), (
        f"it: atteso V = -ln 4 = {-np.log(4.0):.4f}, ottenuto {v}\n"
        f"en: expected V = -ln 4 = {-np.log(4.0):.4f}, got {v}"
    )


def test_game_value_and_optimality():
    """it: V(D*, G) = -1.2535 per l'esempio a tre esiti, e nessun altro D fa meglio
    en: V(D*, G) = -1.2535 for the three-outcome example, and no other D does better"""
    p_data = [0.5, 0.3, 0.2]
    p_g = [0.2, 0.3, 0.5]
    d_star = optimal_discriminator(p_data, p_g)
    v_star = game_value(p_data, p_g, d_star)
    assert np.isclose(v_star, -1.2534657, atol=1e-6), (
        f"it: atteso V(D*, G) = -1.2535, ottenuto {v_star}\n"
        f"en: expected V(D*, G) = -1.2535, got {v_star}"
    )
    v_half = game_value(p_data, p_g, [0.5, 0.5, 0.5])
    v_other = game_value(p_data, p_g, [0.6, 0.5, 0.4])
    assert np.isclose(v_half, -np.log(4.0), atol=1e-9), (
        f"it: con D = 1/2 atteso -ln 4 = -1.3863, ottenuto {v_half}\n"
        f"en: with D = 1/2 expected -ln 4 = -1.3863, got {v_half}"
    )
    assert np.isclose(v_other, -1.2932302, atol=1e-6), (
        f"it: con D = (0.6, 0.5, 0.4) atteso V = -1.2932, ottenuto {v_other}\n"
        f"en: with D = (0.6, 0.5, 0.4) expected V = -1.2932, got {v_other}"
    )
    assert v_star > v_other > v_half, (
        f"it: D* deve dare il valore più alto: {v_star}, {v_other}, {v_half}\n"
        f"en: D* must give the highest value: {v_star}, {v_other}, {v_half}"
    )


def test_game_value_ignores_zero_probability_outcomes():
    """it: un esito con probabilità 0 non contribuisce (0 ln 0 = 0)
    en: an outcome with probability 0 contributes nothing (0 ln 0 = 0)"""
    v = game_value([1.0, 0.0], [0.0, 1.0], [1.0, 0.0])
    assert np.isfinite(v) and abs(v) < 1e-9, (
        f"it: con D* = (1, 0) su distribuzioni disgiunte V vale 0, ottenuto {v}\n"
        f"en: with D* = (1, 0) on disjoint distributions V is 0, got {v}"
    )
