import math


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def test_length_and_position_zero():
    """it: ha d_model componenti e, in posizione 0, vale (0, 1, 0, 1, ...)
    en: has d_model components and, at position 0, equals (0, 1, 0, 1, ...)"""
    v = sinusoidal_pe(0, 8)
    assert len(v) == 8, (
        f"it: servono 8 componenti, ne ho trovate {len(v)}\n"
        f"en: expected 8 components, got {len(v)}"
    )
    assert all(abs(a - b) < 1e-12 for a, b in zip(v, [0, 1, 0, 1, 0, 1, 0, 1])), (
        f"it: in posizione 0 atteso (0, 1, 0, 1, ...), ottenuto {v}\n"
        f"en: at position 0 expected (0, 1, 0, 1, ...), got {v}"
    )


def test_worked_example():
    """it: con d_model = 4 la posizione 2 vale (sin 2, cos 2, sin 0.02, cos 0.02) = (0.9093, -0.4161, 0.0200, 0.9998)
    en: with d_model = 4 position 2 equals (sin 2, cos 2, sin 0.02, cos 0.02) = (0.9093, -0.4161, 0.0200, 0.9998)"""
    v = sinusoidal_pe(2, 4)
    expected = [0.9093, -0.4161, 0.0200, 0.9998]
    assert len(v) == 4 and all(abs(a - b) < 1e-4 for a, b in zip(v, expected)), (
        f"it: atteso {expected}, ottenuto {[round(x, 4) for x in v]} (ordine: seno, coseno, seno, coseno)\n"
        f"en: expected {expected}, got {[round(x, 4) for x in v]} (order: sine, cosine, sine, cosine)"
    )


def test_frequencies():
    """it: la coppia k gira con omega_k = base ** (-2k / d_model): con d_model = 8 sono 1, 0.1, 0.01, 0.001
    en: pair k turns with omega_k = base ** (-2k / d_model): with d_model = 8 they are 1, 0.1, 0.01, 0.001"""
    v = sinusoidal_pe(1, 8)
    assert len(v) == 8, (
        f"it: servono 8 componenti, ne ho trovate {len(v)}\n"
        f"en: expected 8 components, got {len(v)}"
    )
    for k, omega in enumerate([1, 0.1, 0.01, 0.001]):
        assert abs(v[2 * k] - math.sin(omega)) < 1e-9 and abs(v[2 * k + 1] - math.cos(omega)) < 1e-9, (
            f"it: la coppia {k} deve usare omega = {omega}: attesi ({math.sin(omega):.4f}, {math.cos(omega):.4f}), ottenuti ({v[2 * k]:.4f}, {v[2 * k + 1]:.4f})\n"
            f"en: pair {k} must use omega = {omega}: expected ({math.sin(omega):.4f}, {math.cos(omega):.4f}), got ({v[2 * k]:.4f}, {v[2 * k + 1]:.4f})"
        )


def test_base_is_a_parameter():
    """it: la base è un parametro: con base = 100 e d_model = 4 la seconda coppia gira con omega = 0.1
    en: the base is a parameter: with base = 100 and d_model = 4 the second pair turns with omega = 0.1"""
    v = sinusoidal_pe(1, 4, base=100)
    assert len(v) == 4 and abs(v[2] - math.sin(0.1)) < 1e-9, (
        f"it: con base = 100 atteso sin(0.1) = {math.sin(0.1):.4f}, ottenuto {v}: usi il parametro base?\n"
        f"en: with base = 100 expected sin(0.1) = {math.sin(0.1):.4f}, got {v}: are you using the base parameter?"
    )


def test_unit_circle_pairs():
    """it: ogni coppia sta sul cerchio unitario, quindi il quadrato della lunghezza è d_model / 2
    en: every pair lies on the unit circle, so the squared length is d_model / 2"""
    for d in (4, 16, 64):
        v = sinusoidal_pe(37, d)
        assert abs(dot(v, v) - d / 2) < 1e-9, (
            f"it: con d_model = {d} atteso |p|^2 = {d / 2}, ottenuto {dot(v, v):.6f}\n"
            f"en: with d_model = {d} expected |p|^2 = {d / 2}, got {dot(v, v):.6f}"
        )


def test_dot_product_depends_only_on_the_offset():
    """it: p_m . p_n dipende solo da m - n: (3, 10) e (20, 27) danno lo stesso numero, uguale alla somma dei coseni
    en: p_m . p_n depends only on m - n: (3, 10) and (20, 27) give the same number, equal to the sum of cosines"""
    d = 16
    a = dot(sinusoidal_pe(3, d), sinusoidal_pe(10, d))
    b = dot(sinusoidal_pe(20, d), sinusoidal_pe(27, d))
    closed = sum(math.cos(7 * 10000 ** (-2 * k / d)) for k in range(d // 2))
    assert abs(a - b) < 1e-9, (
        f"it: stessa distanza 7 ma prodotti scalari diversi: {a:.6f} e {b:.6f}\n"
        f"en: same offset 7 but different dot products: {a:.6f} and {b:.6f}"
    )
    assert abs(a - closed) < 1e-9, (
        f"it: atteso la somma dei coseni {closed:.6f}, ottenuto {a:.6f}\n"
        f"en: expected the sum of cosines {closed:.6f}, got {a:.6f}"
    )
