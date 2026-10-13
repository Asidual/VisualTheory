import numpy as np


def _weights(seed, n, blocks, scale=1.0):
    rng = np.random.default_rng(seed)
    return [scale * rng.normal(size=(n, n)) / np.sqrt(n) for _ in range(blocks)]


def test_one_neuron_block():
    """it: un blocco con un neurone, W = 1, beta = 0.3, x = 0.5: z1 = 0.5 + 0.3 tanh(0.5) e dz1/dx = 1 + 0.3 (1 - tanh^2(0.5))
    en: one block with one neuron, W = 1, beta = 0.3, x = 0.5: z1 = 0.5 + 0.3 tanh(0.5) and dz1/dx = 1 + 0.3 (1 - tanh^2(0.5))"""
    zs, grad = residual_grad([0.5], [np.array([[1.0]])], 0.3)
    assert len(zs) == 2, (
        f"it: con un blocco servono 2 elementi in zs (z_0 e z_1), ne ho trovati {len(zs)}\n"
        f"en: one block needs 2 entries in zs (z_0 and z_1), found {len(zs)}"
    )
    assert np.allclose(zs[1], [0.5 + 0.3 * np.tanh(0.5)]), (
        f"it: atteso z_1 = 0.6386, ottenuto {zs[1]}\n"
        f"en: expected z_1 = 0.6386, got {zs[1]}"
    )
    expected = 1.0 + 0.3 * (1.0 - np.tanh(0.5) ** 2)
    assert np.allclose(grad, [expected]), (
        f"it: atteso dz_1/dx = 1 + F'(x) = {expected:.4f}, ottenuto {grad}\n"
        f"en: expected dz_1/dx = 1 + F'(x) = {expected:.4f}, got {grad}"
    )


def test_zero_branch_is_identity():
    """it: con beta = 0 (o pesi nulli) ogni blocco e l'identita: z_B = x e il gradiente vale 1 ovunque
    en: with beta = 0 (or zero weights) every block is the identity: z_B = x and the gradient is 1 everywhere"""
    x0 = np.array([0.3, -1.2, 0.8, 2.0])
    for ws, beta in [(_weights(1, 4, 5), 0.0), ([np.zeros((4, 4))] * 5, 1.0)]:
        zs, grad = residual_grad(x0, ws, beta)
        assert np.allclose(zs[-1], x0), (
            f"it: un ramo nullo deve lasciare z_B = x0, ottenuto {zs[-1]}\n"
            f"en: a zero branch must leave z_B = x0, got {zs[-1]}"
        )
        assert np.allclose(grad, np.ones(4)), (
            f"it: con un ramo nullo il gradiente deve valere 1 ovunque (il termine 'delta +'), ottenuto {grad}\n"
            f"en: with a zero branch the gradient must be 1 everywhere (the 'delta +' term), got {grad}"
        )


def test_gradient_matches_finite_differences():
    """it: il gradiente coincide con le differenze finite di s = somma(z_B)
    en: the gradient matches the finite differences of s = sum(z_B)"""
    x0 = np.array([0.4, -0.7, 1.1, 0.2, -0.3])
    ws = _weights(3, 5, 4)
    beta = 0.8
    zs, grad = residual_grad(x0, ws, beta)
    numeric = np.zeros(5)
    h = 1e-6
    for i in range(5):
        up, down = x0.copy(), x0.copy()
        up[i] += h
        down[i] -= h
        numeric[i] = (residual_grad(up, ws, beta)[0][-1].sum() - residual_grad(down, ws, beta)[0][-1].sum()) / (2 * h)
    assert np.allclose(grad, numeric, atol=1e-6), (
        f"it: gradiente {grad}, differenze finite {numeric}\n"
        f"en: gradient {grad}, finite differences {numeric}"
    )


def test_deep_branch_keeps_gradient_alive():
    """it: con 30 blocchi e un ramo debole il gradiente resta di ordine 1, non svanisce come in una rete senza salti
    en: with 30 blocks and a weak branch the gradient stays of order 1, it does not vanish as in a network without skips"""
    x0 = np.linspace(-1.0, 1.0, 6)
    zs, grad = residual_grad(x0, _weights(5, 6, 30), 0.2)
    assert len(zs) == 31, (
        f"it: servono 31 elementi in zs, ne ho trovati {len(zs)}\n"
        f"en: zs needs 31 entries, found {len(zs)}"
    )
    norm = float(np.linalg.norm(grad))
    assert 1.0 < norm < 10.0 and np.all(np.abs(grad) > 0.1), (
        f"it: dopo 30 blocchi attesa una norma tra 1 e 10 e componenti > 0.1, ottenuto norma {norm:.3g}, {np.round(grad, 3)}\n"
        f"en: after 30 blocks expected a norm between 1 and 10 and components > 0.1, got norm {norm:.3g}, {np.round(grad, 3)}"
    )


def test_input_unchanged_and_history_independent():
    """it: x0 non viene modificato e gli elementi di zs sono copie distinte
    en: x0 is not modified and the entries of zs are distinct copies"""
    x0 = np.array([0.5, -0.5, 1.5])
    before = x0.copy()
    ws = _weights(7, 3, 4)
    zs, _ = residual_grad(x0, ws, 1.0)
    assert np.array_equal(x0, before), (
        f"it: x0 e stato modificato sul posto: {x0}\n"
        f"en: x0 was modified in place: {x0}"
    )
    assert np.array_equal(zs[0], before), (
        f"it: zs[0] deve essere l'ingresso, invece e {zs[0]}: aggiungi z.copy(), non z\n"
        f"en: zs[0] must be the input, but it is {zs[0]}: append z.copy(), not z"
    )
    assert not np.allclose(zs[1], zs[2]) and not np.allclose(zs[2], zs[3]), (
        "it: gli elementi di zs sono uguali tra loro (stesso array modificato sul posto?)\n"
        "en: the entries of zs are equal to each other (same array modified in place?)"
    )
