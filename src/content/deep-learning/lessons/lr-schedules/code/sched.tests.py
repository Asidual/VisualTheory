import numpy as np


def test_length_and_peak():
    """it: restituisce T valori e il picco eta_max compare alla fine del warmup
    en: returns T values and the peak eta_max shows up at the end of the warmup"""
    etas = np.asarray(cosine_warmup(24, 0.1, 0.0, 4))
    assert etas.shape == (24,), (
        f"it: servono 24 valori, ne ho trovati {etas.shape}\n"
        f"en: expected 24 values, got {etas.shape}"
    )
    assert np.isclose(etas[3], 0.1) and np.isclose(etas[4], 0.1), (
        f"it: eta_3 e eta_4 devono valere 0.1, ottenuti {etas[3]} e {etas[4]}\n"
        f"en: eta_3 and eta_4 must be 0.1, got {etas[3]} and {etas[4]}"
    )


def test_warmup_is_linear():
    """it: durante il warmup eta_t = eta_max (t + 1) / W
    en: during the warmup eta_t = eta_max (t + 1) / W"""
    etas = np.asarray(cosine_warmup(24, 0.1, 0.0, 4))
    assert np.allclose(etas[:4], [0.025, 0.05, 0.075, 0.1]), (
        f"it: atteso [0.025, 0.05, 0.075, 0.1] nel warmup, ottenuto {etas[:4]}\n"
        f"en: expected [0.025, 0.05, 0.075, 0.1] during the warmup, got {etas[:4]}"
    )


def test_cosine_values():
    """it: dopo il warmup vale eta_min + (eta_max - eta_min)(1 + cos(pi s / T'))/2 con s = t - W
    en: after the warmup it equals eta_min + (eta_max - eta_min)(1 + cos(pi s / T'))/2 with s = t - W"""
    etas = np.asarray(cosine_warmup(24, 0.1, 0.0, 4))
    expected = {9: 0.0853553, 14: 0.05, 19: 0.0146447, 23: 0.000616}
    for t, value in expected.items():
        assert np.isclose(etas[t], value, atol=1e-6), (
            f"it: atteso eta_{t} = {value}, ottenuto {etas[t]:.6f}. Controlla s = t - W e T' = T - W\n"
            f"en: expected eta_{t} = {value}, got {etas[t]:.6f}. Check s = t - W and T' = T - W"
        )


def test_eta_min_and_no_warmup():
    """it: con eta_min > 0 il coseno non scende sotto eta_min; con W = 0 si parte da eta_max
    en: with eta_min > 0 the cosine never goes below eta_min; with W = 0 it starts at eta_max"""
    etas = np.asarray(cosine_warmup(25, 0.2, 0.02, 5))
    assert np.isclose(etas[10], 0.17364, atol=1e-5) and np.isclose(etas[15], 0.11, atol=1e-9), (
        f"it: atteso eta_10 = 0.17364 e eta_15 = 0.11, ottenuti {etas[10]:.5f} e {etas[15]:.5f}\n"
        f"en: expected eta_10 = 0.17364 and eta_15 = 0.11, got {etas[10]:.5f} and {etas[15]:.5f}"
    )
    assert etas.min() >= 0.02 - 1e-12, (
        f"it: il minimo {etas.min():.5f} è sotto eta_min = 0.02\n"
        f"en: the minimum {etas.min():.5f} is below eta_min = 0.02"
    )
    flat = np.asarray(cosine_warmup(10, 1.0, 0.0, 0))
    assert np.isclose(flat[0], 1.0) and np.all(np.diff(flat) <= 1e-12), (
        f"it: con W = 0 eta_0 deve valere 1.0 e lo schedule non può salire, ottenuto {flat}\n"
        f"en: with W = 0, eta_0 must be 1.0 and the schedule cannot rise, got {flat}"
    )
