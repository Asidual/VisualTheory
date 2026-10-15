import math

S = lambda a: [0.2 * a[0], -0.5 * a[1]]
M = lambda a: [a[1], a[0]]


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol


def close_list(a, b, tol=1e-6):
    return len(a) == len(b) and all(close(u, v, tol) for u, v in zip(a, b))


def test_forward_values():
    """it: con x = (1, -2, 0.5, 3), s(a) = (0.2 a1, -0.5 a2), m(a) = (a2, a1) si ottiene y = (1, -2, -1.3893, 9.1548)
    en: with x = (1, -2, 0.5, 3), s(a) = (0.2 a1, -0.5 a2), m(a) = (a2, a1) you get y = (1, -2, -1.3893, 9.1548)"""
    y, _ = affine_coupling_forward([1.0, -2.0, 0.5, 3.0], S, M)
    want = [1.0, -2.0, 0.5 * math.exp(0.2) - 2.0, 3.0 * math.exp(1.0) + 1.0]
    assert close_list(y, want, 1e-6), (
        f"it: atteso y = {want}, ottenuto {y}: y_b = x_b * exp(s(x_a)) + m(x_a)\n"
        f"en: expected y = {want}, got {y}: y_b = x_b * exp(s(x_a)) + m(x_a)"
    )


def test_conditioning_half_is_untouched():
    """it: la meta che condiziona passa invariata (altrimenti s e m non si potrebbero ricalcolare all'inversione)
    en: the conditioning half passes through unchanged (otherwise s and m could not be recomputed when inverting)"""
    x = [0.7, -1.3, 2.0, 0.4]
    y, _ = affine_coupling_forward(x, S, M)
    assert len(y) == len(x), (
        f"it: y deve avere {len(x)} numeri, ne ha {len(y)}\n"
        f"en: y must have {len(x)} numbers, it has {len(y)}"
    )
    assert list(y[:2]) == x[:2], (
        f"it: i primi due numeri dovevano restare {x[:2]}, sono {list(y[:2])}: hai trasformato anche x_a?\n"
        f"en: the first two numbers had to stay {x[:2]}, they are {list(y[:2])}: did you transform x_a too?"
    )


def test_log_det_is_sum_of_s():
    """it: ln|det J| = somma di s(x_a) = 0.2 + 1.0 = 1.2 per x_a = (1, -2); non dipende da m ne' da x_b
    en: ln|det J| = sum of s(x_a) = 0.2 + 1.0 = 1.2 for x_a = (1, -2); it does not depend on m or x_b"""
    _, log_det = affine_coupling_forward([1.0, -2.0, 0.5, 3.0], S, M)
    assert close(log_det, 1.2), (
        f"it: atteso log_det = 1.2, ottenuto {log_det}: manca il termine del determinante?\n"
        f"en: expected log_det = 1.2, got {log_det}: is the determinant term missing?"
    )
    _, other = affine_coupling_forward([1.0, -2.0, -4.0, 9.0], S, lambda a: [5.0, -7.0])
    assert close(other, 1.2), (
        f"it: il log-determinante non deve dipendere da x_b ne' da m: atteso 1.2, ottenuto {other}\n"
        f"en: the log-determinant must not depend on x_b or m: expected 1.2, got {other}"
    )


def test_inverse_values_and_roundtrip():
    """it: l'inversa riporta y in x; x -> y -> x ritrova l'ingresso (anche con 6 numeri e s non invertibile)
    en: the inverse maps y back to x; x -> y -> x recovers the input (even with 6 numbers and a non-invertible s)"""
    s6 = lambda a: [math.sin(a[0]) + a[1], 0.3 * a[2], a[0] * a[0] - 1.0]
    m6 = lambda a: [abs(a[0]), 1.0, a[1] * a[2]]
    x = [0.4, -1.1, 0.8, 2.0, -0.5, 1.5]
    y, _ = affine_coupling_forward(x, s6, m6)
    back, _ = affine_coupling_inverse(y, s6, m6)
    assert close_list(back, x, 1e-9), (
        f"it: andata e ritorno devono ridare x = {x}, ottenuto {back}: nell'inversa s e m si calcolano su y_a, e x_b = (y_b - m) * exp(-s)\n"
        f"en: there and back must give x = {x}, got {back}: in the inverse s and m are computed on y_a, and x_b = (y_b - m) * exp(-s)"
    )
    y2 = [1.0, -2.0, 0.5 * math.exp(0.2) - 2.0, 3.0 * math.exp(1.0) + 1.0]
    x2, _ = affine_coupling_inverse(y2, S, M)
    assert close_list(x2, [1.0, -2.0, 0.5, 3.0], 1e-9), (
        f"it: l'inversa di (1, -2, -1.3893, 9.1548) e' (1, -2, 0.5, 3), ottenuto {x2}\n"
        f"en: the inverse of (1, -2, -1.3893, 9.1548) is (1, -2, 0.5, 3), got {x2}"
    )


def test_inverse_log_det_has_the_opposite_sign():
    """it: il log-determinante dell'inversa e' meno quello della mappa diretta: -1.2
    en: the log-determinant of the inverse is minus that of the forward map: -1.2"""
    y, forward_log_det = affine_coupling_forward([1.0, -2.0, 0.5, 3.0], S, M)
    _, inverse_log_det = affine_coupling_inverse(y, S, M)
    assert close(inverse_log_det, -1.2), (
        f"it: atteso -1.2, ottenuto {inverse_log_det}: nell'inversa il segno si ribalta, -somma di s(y_a)\n"
        f"en: expected -1.2, got {inverse_log_det}: the sign flips in the inverse, -sum of s(y_a)"
    )
    assert close(forward_log_det + inverse_log_det, 0.0), (
        f"it: diretta + inversa devono dare 0, danno {forward_log_det + inverse_log_det}\n"
        f"en: forward + inverse must give 0, they give {forward_log_det + inverse_log_det}"
    )
