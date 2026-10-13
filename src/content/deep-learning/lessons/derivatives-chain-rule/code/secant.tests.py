def square(x):
    return x * x


def test_wide_secant():
    """it: la secante di x^2 tra 1 e 2 ha pendenza 3
    en: the secant of x^2 between 1 and 2 has slope 3"""
    s = secant_slope(square, 1.0, 1.0)
    assert abs(s - 3.0) < 1e-9, (
        f"it: con h=1 atteso (4 - 1) / 1 = 3, ottenuto {s}\n"
        f"en: with h=1 expected (4 - 1) / 1 = 3, got {s}"
    )


def test_narrower_secant():
    """it: con h = 0.1 la pendenza vale 2.1, cioè la derivata più h
    en: with h = 0.1 the slope is 2.1, that is the derivative plus h"""
    s = secant_slope(square, 1.0, 0.1)
    assert abs(s - 2.1) < 1e-9, (
        f"it: con h=0.1 atteso (1.21 - 1) / 0.1 = 2.1, ottenuto {s}\n"
        f"en: with h=0.1 expected (1.21 - 1) / 0.1 = 2.1, got {s}"
    )


def test_tends_to_the_derivative():
    """it: riducendo h la secante si avvicina alla derivata 2x
    en: as h shrinks the secant approaches the derivative 2x"""
    errors = [abs(secant_slope(square, 3.0, h) - 6.0) for h in (1.0, 0.1, 0.01)]
    assert errors[0] > errors[1] > errors[2], (
        f"it: l'errore dovrebbe diminuire con h, invece è {errors}\n"
        f"en: the error should shrink with h, but it is {errors}"
    )
    assert errors[2] < 0.011, (
        f"it: con h=0.01 in x=3 l'errore dovrebbe essere 0.01, è {errors[2]}\n"
        f"en: with h=0.01 at x=3 the error should be 0.01, it is {errors[2]}"
    )


def test_negative_h():
    """it: funziona anche con h negativo (secante a sinistra)
    en: it also works with a negative h (secant on the left)"""
    s = secant_slope(square, 1.0, -0.5)
    assert abs(s - 1.5) < 1e-9, (
        f"it: con h=-0.5 atteso (0.25 - 1) / (-0.5) = 1.5, ottenuto {s}\n"
        f"en: with h=-0.5 expected (0.25 - 1) / (-0.5) = 1.5, got {s}"
    )
