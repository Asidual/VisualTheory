import numpy as np


def _rms_per_layer(method, n=256, depth=20, batch=128, seed=0):
    # Usa solo weight_std dell'utente / uses only the user's weight_std
    rng = np.random.default_rng(seed)
    a = rng.standard_normal((n, batch))
    result = []
    for _ in range(depth):
        w = weight_std(method, n, n) * rng.standard_normal((n, n))
        a = np.maximum(0.0, w @ a)
        result.append(float(np.sqrt(np.mean(a**2))))
    return result


def test_lecun():
    """it: LeCun ha varianza 1/n_in, quindi per n_in = 100 la deviazione standard e' 0.1
    en: LeCun has variance 1/n_in, so for n_in = 100 the standard deviation is 0.1"""
    got = float(weight_std("lecun", 100, 50))
    assert abs(got - 0.1) < 1e-9, (
        f"it: weight_std('lecun', 100, 50) deve valere 0.1 (radice di 1/100), ottenuto {got}\n"
        f"en: weight_std('lecun', 100, 50) should be 0.1 (square root of 1/100), got {got}"
    )


def test_xavier():
    """it: Xavier ha varianza 2/(n_in + n_out): per 256 -> 128 la varianza e' 2/384 e la deviazione standard 0.0722
    en: Xavier has variance 2/(n_in + n_out): for 256 -> 128 the variance is 2/384 and the standard deviation 0.0722"""
    got = float(weight_std("xavier", 256, 128))
    assert abs(got - (2 / 384) ** 0.5) < 1e-9, (
        f"it: atteso sqrt(2/384) = 0.07217, ottenuto {got}. Hai usato n_in + n_out?\n"
        f"en: expected sqrt(2/384) = 0.07217, got {got}. Did you use n_in + n_out?"
    )
    square = float(weight_std("xavier", 100, 100))
    assert abs(square - 0.1) < 1e-9, (
        f"it: per uno strato quadrato 100 x 100 Xavier coincide con LeCun (0.1), ottenuto {square}\n"
        f"en: for a square 100 x 100 layer Xavier equals LeCun (0.1), got {square}"
    )


def test_he():
    """it: He ha varianza 2/n_in: per n_in = 512 la deviazione standard e' sqrt(2/512) = 0.0625
    en: He has variance 2/n_in: for n_in = 512 the standard deviation is sqrt(2/512) = 0.0625"""
    got = float(weight_std("he", 512, 10))
    assert abs(got - 0.0625) < 1e-9, (
        f"it: atteso 0.0625 (radice di 2/512), ottenuto {got}. n_out non conta per He\n"
        f"en: expected 0.0625 (square root of 2/512), got {got}. n_out does not matter for He"
    )
    ratio = float(weight_std("he", 300, 7)) / float(weight_std("lecun", 300, 7))
    assert abs(ratio - 2**0.5) < 1e-9, (
        f"it: He ha il doppio della varianza di LeCun, quindi la deviazione standard e' sqrt(2) volte: rapporto ottenuto {ratio}\n"
        f"en: He has twice the variance of LeCun, so the standard deviation is sqrt(2) times larger: got ratio {ratio}"
    )


def test_returns_standard_deviation_not_variance():
    """it: la funzione restituisce sigma_w, non sigma_w^2: i pesi generati hanno deviazione standard coerente
    en: the function returns sigma_w, not sigma_w^2: the generated weights have a matching standard deviation"""
    rng = np.random.default_rng(1)
    w = weight_std("he", 400, 400) * rng.standard_normal((400, 400))
    assert abs(float(w.std()) - (2 / 400) ** 0.5) < 0.002, (
        f"it: deviazione standard empirica {float(w.std()):.4f}, attesa {(2 / 400) ** 0.5:.4f}\n"
        f"en: empirical standard deviation {float(w.std()):.4f}, expected {(2 / 400) ** 0.5:.4f}"
    )


def test_he_keeps_the_signal_with_relu():
    """it: con He il segnale ReLU resta di grandezza simile in 20 strati
    en: with He the ReLU signal keeps a similar size over 20 layers"""
    rms = _rms_per_layer("he")
    assert 0.5 < min(rms) and max(rms) < 2.0, (
        f"it: con He la radice del momento secondo deve restare tra 0.5 e 2 in tutti gli strati, ho trovato da {min(rms):.3f} a {max(rms):.3f}\n"
        f"en: with He the root of the second moment should stay between 0.5 and 2 in every layer, found {min(rms):.3f} to {max(rms):.3f}"
    )


def test_xavier_shrinks_the_signal_with_relu():
    """it: con Xavier e ReLU il momento secondo si dimezza a ogni strato: dopo 20 strati e' circa 2^-20
    en: with Xavier and ReLU the second moment halves at every layer: after 20 layers it is about 2^-20"""
    rms = _rms_per_layer("xavier")
    assert rms[-1] < 0.01, (
        f"it: con Xavier e ReLU dopo 20 strati la radice del momento secondo dovrebbe essere sotto 0.01 (circa 2^-10 = 0.001), ottenuto {rms[-1]:.4f}\n"
        f"en: with Xavier and ReLU after 20 layers the root of the second moment should be below 0.01 (about 2^-10 = 0.001), got {rms[-1]:.4f}"
    )
