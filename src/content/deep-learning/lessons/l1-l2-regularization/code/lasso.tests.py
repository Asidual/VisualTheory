import numpy as np

C_TWINS = [[1.0, 0.9], [0.9, 1.0]]
B_TWINS = [1.0, 1.2]


def test_soft_threshold_values():
    """it: S(c, t) toglie t in modulo e porta a zero ciò che sta in [-t, t]
    en: S(c, t) removes t in magnitude and sends everything in [-t, t] to zero"""
    out = soft_threshold(np.array([1.95, 1.10, 0.4, -0.4, -2.0]), 1.0)
    assert np.allclose(out, [0.95, 0.10, 0.0, 0.0, -1.0]), (
        f"it: atteso (0.95, 0.10, 0, 0, -1.0), ottenuto {out}\n"
        f"en: expected (0.95, 0.10, 0, 0, -1.0), got {out}"
    )


def test_soft_threshold_exact_zero():
    """it: dentro la soglia il risultato è esattamente 0, non un numero molto piccolo
    en: inside the threshold the result is exactly 0, not a very small number"""
    out = np.asarray(soft_threshold(np.array([0.3, -0.3, 0.99, 1.0]), 1.0))
    assert np.all(out == 0), (
        f"it: atteso zero esatto per |c| <= t, ottenuto {out}\n"
        f"en: expected exact zero for |c| <= t, got {out}"
    )


def test_soft_threshold_scalar_and_no_threshold():
    """it: funziona anche su un numero singolo e con t = 0 non cambia nulla
    en: it also works on a single number and with t = 0 nothing changes"""
    assert abs(float(soft_threshold(2.5, 0.5)) - 2.0) < 1e-12, (
        f"it: S(2.5, 0.5) deve valere 2.0, ottenuto {soft_threshold(2.5, 0.5)}\n"
        f"en: S(2.5, 0.5) should be 2.0, got {soft_threshold(2.5, 0.5)}"
    )
    values = np.array([-1.5, 0.0, 0.7])
    assert np.allclose(soft_threshold(values, 0.0), values), (
        f"it: con t = 0 atteso {values}, ottenuto {soft_threshold(values, 0.0)}\n"
        f"en: with t = 0 expected {values}, got {soft_threshold(values, 0.0)}"
    )


def test_soft_threshold_does_not_modify_input():
    """it: l'array in ingresso non viene modificato
    en: the input array is not modified"""
    values = np.array([2.0, -3.0, 0.5])
    soft_threshold(values, 1.0)
    assert np.allclose(values, [2.0, -3.0, 0.5]), (
        f"it: l'ingresso è stato modificato sul posto: ora vale {values}\n"
        f"en: the input was modified in place: it is now {values}"
    )


def test_uncorrelated_features_reduce_to_soft_threshold():
    """it: con C = I ogni peso è S(b_j, lam): (1.95, 1.10) con lam = 1 diventa (0.95, 0.10)
    en: with C = I every weight is S(b_j, lam): (1.95, 1.10) with lam = 1 becomes (0.95, 0.10)"""
    out = lasso_cd(np.eye(2), [1.95, 1.10], 1.0)
    assert np.allclose(out, [0.95, 0.10]), (
        f"it: atteso (0.95, 0.10), ottenuto {out}\n"
        f"en: expected (0.95, 0.10), got {out}"
    )


def test_twins_keep_one_and_drop_the_other():
    """it: due feature gemelle (correlazione 0.9): con lam = 0.5 il lasso azzera il primo peso e tiene il secondo, 0.7
    en: two twin features (correlation 0.9): with lam = 0.5 the lasso zeroes the first weight and keeps the second, 0.7"""
    out = lasso_cd(C_TWINS, B_TWINS, 0.5)
    assert out[0] == 0.0, (
        f"it: il primo peso deve essere esattamente 0, ottenuto {out[0]}\n"
        f"en: the first weight must be exactly 0, got {out[0]}"
    )
    assert abs(out[1] - 0.7) < 1e-9, (
        f"it: il secondo peso deve valere 0.7, ottenuto {out[1]}\n"
        f"en: the second weight must be 0.7, got {out[1]}"
    )


def test_updates_use_fresh_values():
    """it: dopo UNO sweep con lam = 0.2 si ha (0.8, 0.28): il secondo peso usa subito il primo aggiornato
    en: after ONE sweep with lam = 0.2 we get (0.8, 0.28): the second weight immediately uses the updated first one"""
    out = lasso_cd(C_TWINS, B_TWINS, 0.2, sweeps=1)
    assert np.allclose(out, [0.8, 0.28]), (
        f"it: atteso (0.8, 0.28), ottenuto {out}\n"
        f"en: expected (0.8, 0.28), got {out}"
    )


def test_lambda_zero_is_least_squares_and_large_lambda_is_zero():
    """it: con lam = 0 si ottiene la soluzione C^-1 b; con lam >= max|b_j| tutti i pesi sono zero
    en: with lam = 0 we get the solution C^-1 b; with lam >= max|b_j| every weight is zero"""
    ols = np.linalg.solve(np.array(C_TWINS), np.array(B_TWINS))
    out = lasso_cd(C_TWINS, B_TWINS, 0.0)
    assert np.allclose(out, ols, atol=1e-6), (
        f"it: con lam = 0 atteso {ols}, ottenuto {out}\n"
        f"en: with lam = 0 expected {ols}, got {out}"
    )
    out = lasso_cd(C_TWINS, B_TWINS, 1.2)
    assert np.all(out == 0), (
        f"it: con lam = 1.2 = max|b_j| atteso (0, 0), ottenuto {out}\n"
        f"en: with lam = 1.2 = max|b_j| expected (0, 0), got {out}"
    )


def test_inputs_are_not_modified():
    """it: C e b non vengono modificati
    en: C and b are not modified"""
    C = np.array(C_TWINS)
    b = np.array(B_TWINS)
    lasso_cd(C, b, 0.3)
    assert np.allclose(C, C_TWINS) and np.allclose(b, B_TWINS), (
        f"it: C o b sono stati modificati sul posto: C = {C}, b = {b}\n"
        f"en: C or b was modified in place: C = {C}, b = {b}"
    )
