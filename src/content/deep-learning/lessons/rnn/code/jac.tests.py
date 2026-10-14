import numpy as np


def _run(Whh, Wxh, b, xs, h1=None):
    """Forward pass; if h1 is given it replaces the first state (used for finite differences)."""
    h = np.zeros(Whh.shape[0])
    states = [h]
    for t, x in enumerate(xs):
        h = np.tanh(Whh @ h + Wxh @ x + b)
        if t == 0 and h1 is not None:
            h = np.array(h1, dtype=float)
        states.append(h)
    return states


def _random_net(seed=5, n=3, T=5):
    rng = np.random.default_rng(seed)
    Whh = rng.normal(size=(n, n)) * 0.9
    Wxh = rng.normal(size=(n, 1))
    b = rng.normal(size=n) * 0.1
    xs = rng.normal(size=(T, 1))
    return Whh, Wxh, b, xs


def test_length_and_first_value():
    """it: restituisce T valori e il primo (t = 1) vale 1, perché dh_1/dh_1 è l'identità
    en: returns T values and the first one (t = 1) is 1, because dh_1/dh_1 is the identity"""
    Whh, Wxh, b, xs = _random_net()
    norms = influence_norms(Whh, _run(Whh, Wxh, b, xs))
    assert len(norms) == 5, (
        f"it: con T=5 servono 5 valori, ne ho trovati {len(norms)}\n"
        f"en: expected 5 values for T=5, got {len(norms)}"
    )
    assert abs(norms[0] - 1.0) < 1e-12, (
        f"it: il primo valore deve essere 1, invece è {norms[0]}\n"
        f"en: the first value must be 1, got {norms[0]}"
    )


def test_one_unit_example_of_the_theory():
    """it: esempio a una unità (Whh = 0.8, stati 0.7616, 0.9231, 0.6282, 0.4641): ||dh_2/dh_1|| = 0.118 e ||dh_4/dh_1|| = 0.036
    en: one-unit example (Whh = 0.8, states 0.7616, 0.9231, 0.6282, 0.4641): ||dh_2/dh_1|| = 0.118 and ||dh_4/dh_1|| = 0.036"""
    states = [np.array([0.0]), np.array([0.7616]), np.array([0.9231]), np.array([0.6282]), np.array([0.4641])]
    norms = influence_norms(np.array([[0.8]]), states)
    assert abs(norms[1] - 0.118) < 1e-3, (
        f"it: atteso ||dh_2/dh_1|| = (1 - 0.9231^2)*0.8 = 0.118, ottenuto {norms[1]:.4f} (la derivata va calcolata in h_2)\n"
        f"en: expected ||dh_2/dh_1|| = (1 - 0.9231^2)*0.8 = 0.118, got {norms[1]:.4f} (the derivative is evaluated at h_2)"
    )
    assert abs(norms[3] - 0.036) < 1e-3, (
        f"it: atteso ||dh_4/dh_1|| = 0.628*0.484*0.118 = 0.036, ottenuto {norms[3]:.4f}\n"
        f"en: expected ||dh_4/dh_1|| = 0.628*0.484*0.118 = 0.036, got {norms[3]:.4f}"
    )


def test_matches_finite_differences():
    """it: coincide con la derivata numerica di h_t rispetto a h_1 (rete a 3 unità, norma spettrale)
    en: matches the numerical derivative of h_t with respect to h_1 (3-unit network, spectral norm)"""
    Whh, Wxh, b, xs = _random_net()
    states = _run(Whh, Wxh, b, xs)
    norms = influence_norms(Whh, states)
    eps = 1e-6
    for t in (2, 3, 4, 5):
        J = np.zeros((3, 3))
        for j in range(3):
            e = np.zeros(3)
            e[j] = eps
            plus = _run(Whh, Wxh, b, xs[:t], h1=states[1] + e)[t]
            minus = _run(Whh, Wxh, b, xs[:t], h1=states[1] - e)[t]
            J[:, j] = (plus - minus) / (2 * eps)
        expected = np.linalg.norm(J, 2)
        assert abs(norms[t - 1] - expected) < 1e-5, (
            f"it: per t={t} atteso ||dh_t/dh_1|| = {expected:.6f}, ottenuto {norms[t - 1]:.6f} "
            f"(controlla l'ordine dei fattori, lo stato usato per D e la norma 2)\n"
            f"en: for t={t} expected ||dh_t/dh_1|| = {expected:.6f}, got {norms[t - 1]:.6f} "
            f"(check the order of the factors, the state used for D and the 2-norm)"
        )


def test_never_above_rho_power():
    """it: con Whh = rho * Q (Q ortogonale) vale ||dh_t/dh_1|| <= rho^(t-1)
    en: with Whh = rho * Q (Q orthogonal) we have ||dh_t/dh_1|| <= rho^(t-1)"""
    rng = np.random.default_rng(11)
    Q, _ = np.linalg.qr(rng.normal(size=(4, 4)))
    for rho in (0.5, 1.0, 2.0):
        Whh = rho * Q
        Wxh = rng.normal(size=(4, 1))
        xs = rng.normal(size=(8, 1))
        norms = influence_norms(Whh, _run(Whh, Wxh, np.zeros(4), xs))
        for t in range(1, 9):
            assert norms[t - 1] <= rho ** (t - 1) + 1e-9, (
                f"it: con rho={rho} e t={t} il valore {norms[t - 1]:.5f} supera il limite rho^(t-1) = {rho ** (t - 1):.5f}\n"
                f"en: with rho={rho} and t={t} the value {norms[t - 1]:.5f} exceeds the bound rho^(t-1) = {rho ** (t - 1):.5f}"
            )
