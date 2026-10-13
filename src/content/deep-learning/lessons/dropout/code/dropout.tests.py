import numpy as np


def test_evaluation_mode_is_the_identity():
    """it: con training=False l'uscita ha gli stessi valori di `a` (in un nuovo array), la maschera e' tutta 1 e `a` non cambia
    en: with training=False the output has the same values as `a` (in a new array), the mask is all ones and `a` is unchanged"""
    a = np.array([1.0, -2.0, 0.5, 3.0])
    before = a.copy()
    out, mask = dropout_forward(a, 0.5, np.random.default_rng(0), training=False)
    assert np.allclose(out, before), (
        f"it: in valutazione l'uscita deve coincidere con a, ottenuto {out}\n"
        f"en: in evaluation the output must equal a, got {out}"
    )
    assert np.allclose(mask, 1.0), (
        f"it: in valutazione la maschera deve essere tutta 1, ottenuto {mask}\n"
        f"en: in evaluation the mask must be all ones, got {mask}"
    )
    assert np.array_equal(a, before), (
        "it: `a` e' stato modificato sul posto: usa una copia\n"
        "en: `a` was modified in place: work on a copy"
    )
    assert not np.shares_memory(out, a), (
        "it: out condivide la memoria con `a`: restituisci una copia (a.copy())\n"
        "en: out shares memory with `a`: return a copy (a.copy())"
    )


def test_kept_units_are_scaled_by_one_over_one_minus_p():
    """it: le unita' accese valgono 1/(1 - p) volte l'originale, le altre 0, e circa una frazione p e' spenta
    en: units that stay on are 1/(1 - p) times the original, the others are 0, and about a fraction p is dropped"""
    p = 0.25
    a = np.ones((400, 50))
    out, mask = dropout_forward(a, p, np.random.default_rng(1))
    values = np.unique(np.round(out, 10))
    assert len(values) == 2 and np.isclose(values[0], 0.0) and np.isclose(values[1], 1 / (1 - p)), (
        f"it: i valori dell'uscita devono essere solo 0 e 1/(1-p) = {1 / (1 - p):.4f}, ottenuti {values}\n"
        f"en: the output values must be only 0 and 1/(1-p) = {1 / (1 - p):.4f}, got {values}"
    )
    dropped = float(np.mean(out == 0))
    assert abs(dropped - p) < 0.02, (
        f"it: la frazione di unita' spente deve essere circa {p}, ottenuta {dropped:.3f}\n"
        f"en: the fraction of dropped units must be about {p}, got {dropped:.3f}"
    )


def test_expected_value_is_preserved():
    """it: la media dell'uscita su molte maschere e' l'attivazione originale (E[m * a / (1 - p)] = a)
    en: the output averaged over many masks is the original activation (E[m * a / (1 - p)] = a)"""
    a = np.array([[0.5, 1.0, 2.0, 4.0]])
    rows = np.repeat(a, 40000, axis=0)
    out, _ = dropout_forward(rows, 0.5, np.random.default_rng(2))
    mean = out.mean(axis=0)
    assert np.allclose(mean, a[0], rtol=0.03), (
        f"it: media attesa {a[0]}, ottenuta {mean}: controlla la scalatura 1/(1-p)\n"
        f"en: expected mean {a[0]}, got {mean}: check the 1/(1-p) scaling"
    )


def test_input_is_not_modified_and_out_is_a_times_mask():
    """it: `a` resta invariato e out = a * mask
    en: `a` is left unchanged and out = a * mask"""
    a = np.array([[1.0, 2.0, 3.0], [4.0, 5.0, 6.0]])
    before = a.copy()
    out, mask = dropout_forward(a, 0.4, np.random.default_rng(3))
    assert np.array_equal(a, before), (
        f"it: `a` e' stato modificato sul posto, ora vale {a}: non fare a *= ..., usa a * mask\n"
        f"en: `a` was modified in place, it is now {a}: do not write a *= ..., use a * mask"
    )
    assert np.allclose(out, before * mask), (
        "it: out deve essere uguale a a * mask\n"
        "en: out must equal a * mask"
    )


def test_a_new_mask_at_every_call_and_reproducible_with_the_same_generator():
    """it: due chiamate successive con lo stesso generatore danno maschere diverse; due generatori con lo stesso seme danno la stessa
    en: two successive calls with the same generator give different masks; two generators with the same seed give the same one"""
    a = np.ones((1, 200))
    rng = np.random.default_rng(4)
    _, m1 = dropout_forward(a, 0.5, rng)
    _, m2 = dropout_forward(a, 0.5, rng)
    assert not np.array_equal(m1, m2), (
        "it: due chiamate hanno dato la stessa maschera: usa il generatore `rng` che ricevi, non crearne uno nuovo\n"
        "en: two calls gave the same mask: use the `rng` you receive, do not create a new one"
    )
    _, n1 = dropout_forward(a, 0.5, np.random.default_rng(5))
    _, n2 = dropout_forward(a, 0.5, np.random.default_rng(5))
    assert np.array_equal(n1, n2), (
        "it: con lo stesso seme la maschera deve essere la stessa: usa solo `rng`, non np.random.rand\n"
        "en: with the same seed the mask must be the same: use only `rng`, not np.random.rand"
    )


def test_p_zero_and_invalid_p():
    """it: p = 0 non cambia nulla; p fuori da [0, 1) solleva ValueError
    en: p = 0 changes nothing; p outside [0, 1) raises ValueError"""
    a = np.array([1.0, 2.0, 3.0])
    out, mask = dropout_forward(a, 0.0, np.random.default_rng(6))
    assert np.allclose(out, a) and np.allclose(mask, 1.0), (
        f"it: con p = 0 attese uscita {a} e maschera 1, ottenuti {out} e {mask}\n"
        f"en: with p = 0 expected output {a} and mask 1, got {out} and {mask}"
    )
    for bad in (1.0, 1.5, -0.1):
        try:
            dropout_forward(a, bad, np.random.default_rng(6))
        except ValueError:
            continue
        raise AssertionError(
            f"it: p = {bad} deve sollevare ValueError\n"
            f"en: p = {bad} must raise ValueError"
        )


def test_backward_follows_the_mask():
    """it: il gradiente e' dout * mask: zero sulle unita' spente, dout/(1-p) su quelle accese
    en: the gradient is dout * mask: zero on dropped units, dout/(1-p) on the ones that stay on"""
    p = 0.5
    a = np.array([[1.0, 2.0, 3.0, 4.0, 5.0, 6.0]])
    dout = np.array([[0.5, -1.0, 2.0, 1.0, -0.5, 3.0]])
    _, mask = dropout_forward(a, p, np.random.default_rng(7))
    grad = dropout_backward(dout, mask)
    off = mask == 0
    assert np.all(grad[off] == 0), (
        f"it: sulle unita' spente il gradiente deve essere 0, ottenuto {grad}\n"
        f"en: on dropped units the gradient must be 0, got {grad}"
    )
    assert np.allclose(grad[~off], dout[~off] / (1 - p)), (
        f"it: sulle unita' accese atteso dout/(1-p) = {dout[~off] / (1 - p)}, ottenuto {grad[~off]}\n"
        f"en: on the units that stay on expected dout/(1-p) = {dout[~off] / (1 - p)}, got {grad[~off]}"
    )
    # Controllo numerico / numerical check: d/da sum(c * out) = c * mask
    eps = 1e-6
    base = np.sum(dout * (a * mask))
    shifted = a.copy()
    shifted[0, 1] += eps
    numeric = (np.sum(dout * (shifted * mask)) - base) / eps
    assert np.isclose(numeric, grad[0, 1], atol=1e-4), (
        f"it: il gradiente numerico e' {numeric:.4f}, quello restituito {grad[0, 1]:.4f}\n"
        f"en: the numerical gradient is {numeric:.4f}, the returned one is {grad[0, 1]:.4f}"
    )
