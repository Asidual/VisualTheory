BETAS = [0.1, 0.2, 0.3]


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol


def test_mean_with_perfect_prediction():
    """it: con x_3 = 0.7156 e rumore predetto -1 la media del passo indietro e' 1.3644
    en: with x_3 = 0.7156 and predicted noise -1 the mean of the backward step is 1.3644"""
    got = ddpm_step(0.7155864734775474, -1.0, BETAS, 3, 0.0)
    assert close(got, 1.3644226), (
        f"it: atteso mu = 1.3644, ottenuto {got}: al denominatore va sqrt(alpha_t), non sqrt(abar_t)\n"
        f"en: expected mu = 1.3644, got {got}: the denominator is sqrt(alpha_t), not sqrt(abar_t)"
    )


def test_mean_another_step():
    """it: con x_2 = 1 e rumore predetto 0.5 la media e' 0.9067
    en: with x_2 = 1 and predicted noise 0.5 the mean is 0.9067"""
    got = ddpm_step(1.0, 0.5, BETAS, 2, 0.0)
    assert close(got, 0.9067454), (
        f"it: per t = 2 atteso 0.9067, ottenuto {got}\n"
        f"en: for t = 2 expected 0.9067, got {got}"
    )


def test_noise_scale():
    """it: il rumore fresco e' scalato da sigma_t = sqrt(beta_t (1 - abar_{t-1}) / (1 - abar_t)) = 0.4115 per t = 3
    en: the fresh noise is scaled by sigma_t = sqrt(beta_t (1 - abar_{t-1}) / (1 - abar_t)) = 0.4115 for t = 3"""
    base = ddpm_step(0.7155864734775474, -1.0, BETAS, 3, 0.0)
    noisy = ddpm_step(0.7155864734775474, -1.0, BETAS, 3, 1.0)
    assert close(noisy - base, 0.4115274), (
        f"it: con noise = 1 la differenza dovrebbe essere sigma_3 = 0.4115, ottenuta {noisy - base}: serve la radice quadrata di beta_t (1 - abar_(t-1)) / (1 - abar_t)\n"
        f"en: with noise = 1 the difference should be sigma_3 = 0.4115, got {noisy - base}: you need the square root of beta_t (1 - abar_(t-1)) / (1 - abar_t)"
    )


def test_last_step_is_noiseless():
    """it: a t = 1 non si aggiunge rumore (abar_0 = 1 dà sigma = 0) e con la predizione giusta si ritrova x0 = 2
    en: at t = 1 no noise is added (abar_0 = 1 gives sigma = 0) and with the right prediction x0 = 2 comes back"""
    x1 = 1.5811388300841895
    quiet = ddpm_step(x1, -1.0, BETAS, 1, 0.0)
    loud = ddpm_step(x1, -1.0, BETAS, 1, 5.0)
    assert close(quiet, 2.0), (
        f"it: a t = 1 atteso x0 = 2, ottenuto {quiet}\n"
        f"en: at t = 1 expected x0 = 2, got {quiet}"
    )
    assert close(loud, quiet, 1e-9), (
        f"it: a t = 1 il rumore fresco deve sparire (sigma = 0), invece il risultato cambia da {quiet} a {loud}\n"
        f"en: at t = 1 the fresh noise must vanish (sigma = 0), but the result changes from {quiet} to {loud}"
    )
