import numpy as np


def test_worked_example():
    """it: con w=1, x=2, b=-1 si ha dy/dw = 2 * 0.1966 = 0.3932 e dy/db = 0.1966
    en: with w=1, x=2, b=-1 we get dy/dw = 2 * 0.1966 = 0.3932 and dy/db = 0.1966"""
    dy_dw, dy_db = neuron_grads(1.0, 2.0, -1.0)
    assert abs(dy_dw - 0.3932238664829637) < 1e-9, (
        f"it: atteso dy/dw = 0.3932 (sigma'(1) * x), ottenuto {dy_dw}\n"
        f"en: expected dy/dw = 0.3932 (sigma'(1) * x), got {dy_dw}"
    )
    assert abs(dy_db - 0.19661193324148185) < 1e-9, (
        f"it: atteso dy/db = 0.1966 (sigma'(1) * 1), ottenuto {dy_db}\n"
        f"en: expected dy/db = 0.1966 (sigma'(1) * 1), got {dy_db}"
    )


def test_zero_input():
    """it: se l'input è 0 il peso non influenza l'uscita: dy/dw = 0
    en: if the input is 0 the weight has no influence on the output: dy/dw = 0"""
    dy_dw, dy_db = neuron_grads(0.7, 0.0, 0.3)
    assert abs(dy_dw) < 1e-12, (
        f"it: con x=0 atteso dy/dw = 0, ottenuto {dy_dw}: manca il fattore interno x?\n"
        f"en: with x=0 expected dy/dw = 0, got {dy_dw}: is the inner factor x missing?"
    )


def test_saturated_neuron():
    """it: con w=2, x=3, b=-1 il neurone è saturo e dy/dw vale circa 0.0199
    en: with w=2, x=3, b=-1 the neuron is saturated and dy/dw is about 0.0199"""
    dy_dw, dy_db = neuron_grads(2.0, 3.0, -1.0)
    assert abs(dy_dw - 0.0199441700123701) < 1e-9, (
        f"it: atteso dy/dw = 3 * sigma'(5) = 0.01994, ottenuto {dy_dw}\n"
        f"en: expected dy/dw = 3 * sigma'(5) = 0.01994, got {dy_dw}"
    )


def test_matches_finite_differences():
    """it: i risultati coincidono con le differenze finite su punti scelti a caso
    en: the results match finite differences at random points"""
    rng = np.random.default_rng(0)
    eps = 1e-6
    for _ in range(5):
        w, x, b = rng.uniform(-2, 2, size=3)
        y = lambda w_, b_: sigmoid(w_ * x + b_)
        num_w = (y(w + eps, b) - y(w - eps, b)) / (2 * eps)
        num_b = (y(w, b + eps) - y(w, b - eps)) / (2 * eps)
        dy_dw, dy_db = neuron_grads(w, x, b)
        assert abs(dy_dw - num_w) < 1e-6, (
            f"it: in w={w:.3f}, x={x:.3f}, b={b:.3f} dy/dw dovrebbe essere {num_w:.6f}, è {dy_dw:.6f}\n"
            f"en: at w={w:.3f}, x={x:.3f}, b={b:.3f} dy/dw should be {num_w:.6f}, it is {dy_dw:.6f}"
        )
        assert abs(dy_db - num_b) < 1e-6, (
            f"it: in w={w:.3f}, x={x:.3f}, b={b:.3f} dy/db dovrebbe essere {num_b:.6f}, è {dy_db:.6f}\n"
            f"en: at w={w:.3f}, x={x:.3f}, b={b:.3f} dy/db should be {num_b:.6f}, it is {dy_db:.6f}"
        )
