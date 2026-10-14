import math

BETAS = [0.1, 0.2, 0.3]


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol


def test_alpha_bar_short():
    """it: abar_t e' il prodotto cumulato di (1 - beta): per (0.1, 0.2, 0.3) fa (0.9, 0.72, 0.504)
    en: abar_t is the running product of (1 - beta): for (0.1, 0.2, 0.3) it is (0.9, 0.72, 0.504)"""
    result = alpha_bar(BETAS)
    assert len(result) == 3, (
        f"it: servono 3 valori (uno per passo), ne ho trovati {len(result)}\n"
        f"en: expected 3 values (one per step), got {len(result)}"
    )
    for got, want in zip(result, [0.9, 0.72, 0.504]):
        assert close(got, want, 1e-9), (
            f"it: atteso (0.9, 0.72, 0.504), ottenuto {result}: controlla di moltiplicare i fattori (1 - beta), partendo da 1\n"
            f"en: expected (0.9, 0.72, 0.504), got {result}: check that you multiply the (1 - beta) factors, starting from 1"
        )


def test_alpha_bar_linear_schedule():
    """it: con lo schedule lineare di Ho et al. (1000 passi, beta da 1e-4 a 0.02) abar_500 = 0.0786 e abar_1000 = 4.04e-5
    en: with the linear schedule of Ho et al. (1000 steps, beta from 1e-4 to 0.02) abar_500 = 0.0786 and abar_1000 = 4.04e-5"""
    betas = [1e-4 + (0.02 - 1e-4) * i / 999 for i in range(1000)]
    result = alpha_bar(betas)
    assert close(result[499], 0.07858724, 1e-7), (
        f"it: abar_500 dovrebbe essere 0.0786, ottenuto {result[499]}\n"
        f"en: abar_500 should be 0.0786, got {result[499]}"
    )
    assert close(result[999], 4.0358e-5, 1e-8), (
        f"it: abar_1000 dovrebbe essere 4.04e-5, ottenuto {result[999]}\n"
        f"en: abar_1000 should be 4.04e-5, got {result[999]}"
    )


def test_signal_weight():
    """it: senza rumore (eps = 0) x_t = sqrt(abar_t) * x0, non abar_t * x0 e non sqrt(alpha_t) * x0
    en: with no noise (eps = 0) x_t = sqrt(abar_t) * x0, not abar_t * x0 and not sqrt(alpha_t) * x0"""
    got = forward_sample(2.0, 0.0, BETAS, 3)
    assert close(got, 2.0 * math.sqrt(0.504)), (
        f"it: atteso 2 * sqrt(0.504) = 1.41986, ottenuto {got}: manca la radice quadrata, oppure hai usato alpha_t invece di abar_t?\n"
        f"en: expected 2 * sqrt(0.504) = 1.41986, got {got}: is the square root missing, or did you use alpha_t instead of abar_t?"
    )


def test_noise_weight():
    """it: senza dato (x0 = 0) x_t = sqrt(1 - abar_t) * eps
    en: with no data (x0 = 0) x_t = sqrt(1 - abar_t) * eps"""
    got = forward_sample(0.0, 1.0, BETAS, 3)
    assert close(got, math.sqrt(0.496)), (
        f"it: atteso sqrt(1 - 0.504) = 0.70427, ottenuto {got}: il peso del rumore e' sqrt(1 - abar_t)\n"
        f"en: expected sqrt(1 - 0.504) = 0.70427, got {got}: the noise weight is sqrt(1 - abar_t)"
    )


def test_all_steps():
    """it: x0 = 2 ed eps = -1 danno x_1 = 1.5811, x_2 = 1.1679, x_3 = 0.7156 (t parte da 1)
    en: x0 = 2 and eps = -1 give x_1 = 1.5811, x_2 = 1.1679, x_3 = 0.7156 (t starts at 1)"""
    for t, want in [(1, 1.5811388), (2, 1.1679060), (3, 0.7155865)]:
        got = forward_sample(2.0, -1.0, BETAS, t)
        assert close(got, want), (
            f"it: per t = {t} atteso {want}, ottenuto {got}: controlla l'indice (t = 1 e' il primo beta)\n"
            f"en: for t = {t} expected {want}, got {got}: check the index (t = 1 is the first beta)"
        )
