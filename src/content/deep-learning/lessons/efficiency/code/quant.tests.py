def test_hand_example_int8():
    """it: l'esempio a mano: [0.31, -1.2, 0.07, 0.9] con 8 bit dà scala 1.2/127 e interi [33, -127, 7, 95]
    en: the hand example: [0.31, -1.2, 0.07, 0.9] with 8 bits gives scale 1.2/127 and integers [33, -127, 7, 95]"""
    q, s = absmax_quantize([0.31, -1.2, 0.07, 0.9], 8)
    assert abs(s - 1.2 / 127) < 1e-12, (
        f"it: la scala deve essere max|x| / 127 = {1.2 / 127:.6f}, ottenuta {s:.6f}\n"
        f"en: the scale must be max|x| / 127 = {1.2 / 127:.6f}, got {s:.6f}"
    )
    assert list(q) == [33, -127, 7, 95], (
        f"it: interi attesi [33, -127, 7, 95], ottenuti {list(q)}\n"
        f"en: expected integers [33, -127, 7, 95], got {list(q)}"
    )


def test_integer_range_for_b_bits():
    """it: l'intervallo è simmetrico, da -(2^(b-1) - 1) a 2^(b-1) - 1: 127 per 8 bit, 7 per 4 bit
    en: the range is symmetric, from -(2^(b-1) - 1) to 2^(b-1) - 1: 127 for 8 bits, 7 for 4 bits"""
    for bits, qmax in [(8, 127), (4, 7), (3, 3)]:
        q, s = absmax_quantize([0.3, -1.0, 0.5, 0.9], bits)
        assert int(np.max(np.abs(q))) == qmax, (
            f"it: con {bits} bit il valore più grande deve diventare {qmax}, invece il massimo è {int(np.max(np.abs(q)))}\n"
            f"en: with {bits} bits the largest value must become {qmax}, but the maximum is {int(np.max(np.abs(q)))}"
        )
        assert abs(s - 1.0 / qmax) < 1e-12, (
            f"it: con {bits} bit la scala deve essere 1/{qmax}, ottenuta {s}\n"
            f"en: with {bits} bits the scale must be 1/{qmax}, got {s}"
        )


def test_four_bits():
    """it: con 4 bit [0.31, -1.2, 0.07, 0.9] dà scala 1.2/7 e interi [2, -7, 0, 5]
    en: with 4 bits [0.31, -1.2, 0.07, 0.9] gives scale 1.2/7 and integers [2, -7, 0, 5]"""
    q, s = absmax_quantize([0.31, -1.2, 0.07, 0.9], 4)
    assert list(q) == [2, -7, 0, 5], (
        f"it: interi attesi [2, -7, 0, 5], ottenuti {list(q)}\n"
        f"en: expected integers [2, -7, 0, 5], got {list(q)}"
    )


def test_scale_comes_from_the_maximum_not_the_mean():
    """it: con un outlier la scala è decisa dal massimo: [0.02, -0.03, 0.01, 0.04, 1.0, -0.02, 0.03, -0.01] -> [3, -4, 1, 5, 127, -3, 4, -1]
    en: with an outlier the scale is set by the maximum: [0.02, -0.03, 0.01, 0.04, 1.0, -0.02, 0.03, -0.01] -> [3, -4, 1, 5, 127, -3, 4, -1]"""
    x = [0.02, -0.03, 0.01, 0.04, 1.0, -0.02, 0.03, -0.01]
    q, s = absmax_quantize(x, 8)
    assert abs(s - 1.0 / 127) < 1e-12, (
        f"it: la scala deve venire dal massimo valore assoluto (1.0), non dalla media: ottenuta {s}\n"
        f"en: the scale must come from the maximum absolute value (1.0), not from the mean: got {s}"
    )
    assert list(q) == [3, -4, 1, 5, 127, -3, 4, -1], (
        f"it: interi attesi [3, -4, 1, 5, 127, -3, 4, -1], ottenuti {list(q)}\n"
        f"en: expected integers [3, -4, 1, 5, 127, -3, 4, -1], got {list(q)}"
    )


def test_round_trip_error_is_at_most_half_a_step():
    """it: dopo la ricostruzione ogni numero sbaglia al più di scala/2, e gli interi sono interi
    en: after reconstruction every number is off by at most scale/2, and the integers are integers"""
    rng = np.random.default_rng(0)
    x = rng.normal(size=100)
    for bits in (8, 4):
        q, s = absmax_quantize(x, bits)
        assert np.issubdtype(np.asarray(q).dtype, np.integer), (
            "it: absmax_quantize deve restituire interi (usa .astype(int))\n"
            "en: absmax_quantize must return integers (use .astype(int))"
        )
        err = np.max(np.abs(x - dequantize(q, s)))
        assert err <= s / 2 + 1e-12, (
            f"it: con {bits} bit l'errore massimo {err:.5f} supera scala/2 = {s / 2:.5f}\n"
            f"en: with {bits} bits the maximum error {err:.5f} exceeds scale/2 = {s / 2:.5f}"
        )


def test_all_zero_vector():
    """it: un vettore di soli zeri non deve dividere per zero: interi tutti 0 e scala positiva
    en: a vector of zeros must not divide by zero: all integers 0 and a positive scale"""
    q, s = absmax_quantize([0.0, 0.0, 0.0], 8)
    assert list(q) == [0, 0, 0] and s > 0 and np.isfinite(s), (
        f"it: attesi interi [0, 0, 0] e scala finita positiva, ottenuti {list(q)} e {s}\n"
        f"en: expected integers [0, 0, 0] and a positive finite scale, got {list(q)} and {s}"
    )
