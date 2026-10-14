import math


def close(a, b, tol=1e-9):
    return abs(a - b) <= tol


def test_reparameterize_formula():
    """it: z = mu + sigma * eps componente per componente
    en: z = mu + sigma * eps componentwise"""
    z = reparameterize([1.0, -2.0], [0.5, 2.0], [2.0, 0.5])
    assert isinstance(z, list) and len(z) == 2, (
        "it: devi restituire una lista con una componente per dimensione\n"
        "en: return a list with one component per dimension"
    )
    assert close(z[0], 2.0) and close(z[1], -1.0), (
        f"it: con mu=[1, -2], sigma=[0.5, 2], eps=[2, 0.5] atteso [2, -1], ottenuto {z}\n"
        f"en: with mu=[1, -2], sigma=[0.5, 2], eps=[2, 0.5] expected [2, -1], got {z}"
    )


def test_reparameterize_zero_noise_gives_the_mean():
    """it: con eps = 0 il punto estratto coincide con la media mu
    en: with eps = 0 the drawn point is the mean mu"""
    z = reparameterize([0.3, -0.7], [0.1, 5.0], [0.0, 0.0])
    assert close(z[0], 0.3) and close(z[1], -0.7), (
        f"it: con eps = 0 serve z = mu, ottenuto {z}\n"
        f"en: with eps = 0 you need z = mu, got {z}"
    )


def test_reparameterize_sigma_scales_only_the_noise():
    """it: sigma moltiplica solo il rumore, non la media
    en: sigma scales only the noise, not the mean"""
    z = reparameterize([2.0], [3.0], [1.0])
    assert close(z[0], 5.0), (
        f"it: atteso 2 + 3 * 1 = 5, ottenuto {z[0]}\n"
        f"en: expected 2 + 3 * 1 = 5, got {z[0]}"
    )


def test_kl_of_the_prior_is_zero():
    """it: il KL tra N(0, 1) e se stessa vale 0
    en: the KL between N(0, 1) and itself is 0"""
    value = kl_gaussian([0.0, 0.0], [1.0, 1.0])
    assert close(value, 0.0), (
        f"it: per mu = 0 e sigma = 1 il KL deve essere 0, ottenuto {value}\n"
        f"en: for mu = 0 and sigma = 1 the KL must be 0, got {value}"
    )


def test_kl_one_dimension():
    """it: mu = 1, sigma = 0.5 dà 0.5 (1 + 0.25 - 1 - ln 0.25) = 0.8181; mu = 0, sigma = 2 dà 0.8069
    en: mu = 1, sigma = 0.5 gives 0.5 (1 + 0.25 - 1 - ln 0.25) = 0.8181; mu = 0, sigma = 2 gives 0.8069"""
    a = kl_gaussian([1.0], [0.5])
    expected_a = 0.5 * (1.0 + 0.25 - 1.0 - math.log(0.25))
    assert close(a, expected_a), (
        f"it: per mu = 1, sigma = 0.5 atteso {expected_a:.4f} (ricorda il fattore 1/2 e la varianza sigma^2), ottenuto {a:.4f}\n"
        f"en: for mu = 1, sigma = 0.5 expected {expected_a:.4f} (remember the factor 1/2 and the variance sigma^2), got {a:.4f}"
    )
    b = kl_gaussian([0.0], [2.0])
    expected_b = 0.5 * (4.0 - 1.0 - math.log(4.0))
    assert close(b, expected_b), (
        f"it: per mu = 0, sigma = 2 atteso {expected_b:.4f}, ottenuto {b:.4f}\n"
        f"en: for mu = 0, sigma = 2 expected {expected_b:.4f}, got {b:.4f}"
    )


def test_kl_uses_the_variance_inside_the_logarithm():
    """it: nel logaritmo c'è sigma^2 (non sigma): ln sigma^2 = 2 ln sigma
    en: the logarithm contains sigma^2 (not sigma): ln sigma^2 = 2 ln sigma"""
    value = kl_gaussian([0.0], [0.1])
    expected = 0.5 * (0.01 - 1.0 - math.log(0.01))
    assert close(value, expected), (
        f"it: per mu = 0, sigma = 0.1 atteso {expected:.4f}, ottenuto {value:.4f}: controlla di usare log(sigma^2), non log(sigma)\n"
        f"en: for mu = 0, sigma = 0.1 expected {expected:.4f}, got {value:.4f}: check that you use log(sigma^2), not log(sigma)"
    )


def test_kl_sign_of_mu_does_not_matter_and_grows_with_distance():
    """it: il KL dipende da mu^2: mu = 2 e mu = -2 danno 2.0 con sigma = 1
    en: the KL depends on mu^2: mu = 2 and mu = -2 give 2.0 with sigma = 1"""
    plus = kl_gaussian([2.0], [1.0])
    minus = kl_gaussian([-2.0], [1.0])
    assert close(plus, 2.0) and close(minus, 2.0), (
        f"it: atteso 2.0 per mu = 2 e mu = -2 (sigma = 1), ottenuto {plus} e {minus}\n"
        f"en: expected 2.0 for mu = 2 and mu = -2 (sigma = 1), got {plus} and {minus}"
    )


def test_kl_sums_over_the_dimensions():
    """it: con due dimensioni si sommano i termini (non si fa la media): 0.4431 + 1.3069 = 1.75
    en: with two dimensions the terms are summed (not averaged): 0.4431 + 1.3069 = 1.75"""
    value = kl_gaussian([0.5, -1.0], [0.5, 2.0])
    assert close(value, 1.75), (
        f"it: per mu = [0.5, -1], sigma = [0.5, 2] atteso 1.75, ottenuto {value}\n"
        f"en: for mu = [0.5, -1], sigma = [0.5, 2] expected 1.75, got {value}"
    )
