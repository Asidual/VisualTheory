import math


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol


def test_single_layer_scale():
    """it: x = 2 z, nel punto x = 0: ln p = ln p_z(0) - ln 2 = -0.9189 - 0.6931 = -1.6121
    en: x = 2 z, at the point x = 0: ln p = ln p_z(0) - ln 2 = -0.9189 - 0.6931 = -1.6121"""
    got = flow_log_prob(0.0, [(2.0, 0.0)])
    assert close(got, -1.6120857), (
        f"it: atteso -1.6121, ottenuto {got}: manca il termine - ln|a| del determinante?\n"
        f"en: expected -1.6121, got {got}: is the - ln|a| determinant term missing?"
    )


def test_single_layer_scale_and_shift():
    """it: x = 2 z + 1, nel punto x = 3: z = 1 e ln p = ln p_z(1) - ln 2 = -2.1121 (la gaussiana N(1, 4) in 3)
    en: x = 2 z + 1, at the point x = 3: z = 1 and ln p = ln p_z(1) - ln 2 = -2.1121 (the Gaussian N(1, 4) at 3)"""
    got = flow_log_prob(3.0, [(2.0, 1.0)])
    assert close(got, -2.1120857), (
        f"it: atteso -2.1121, ottenuto {got}: z = (x - b) / a, e il log-determinante si sottrae\n"
        f"en: expected -2.1121, got {got}: z = (x - b) / a, and the log-determinant is subtracted"
    )


def test_two_layers_in_the_right_order():
    """it: gli strati (2, 1) e (0.5, -1) danno x = z - 0.5: in x = 0 si ha z = 0.5 e ln p = -1.0439 (i due ln|a| si annullano)
    en: the layers (2, 1) and (0.5, -1) give x = z - 0.5: at x = 0 we get z = 0.5 and ln p = -1.0439 (the two ln|a| cancel)"""
    got = flow_log_prob(0.0, [(2.0, 1.0), (0.5, -1.0)])
    assert close(got, -1.0439385), (
        f"it: atteso -1.0439, ottenuto {got}: gli strati si invertono dall'ultimo al primo e i log-determinanti si sommano\n"
        f"en: expected -1.0439, got {got}: layers are inverted from the last to the first and the log-determinants add up"
    )


def test_negative_scale_uses_the_absolute_value():
    """it: x = -2 z, nel punto x = 1: z = -0.5 e ln p = ln p_z(-0.5) - ln|-2| = -1.7370
    en: x = -2 z, at the point x = 1: z = -0.5 and ln p = ln p_z(-0.5) - ln|-2| = -1.7370"""
    got = flow_log_prob(1.0, [(-2.0, 0.0)])
    assert close(got, -1.7370857), (
        f"it: atteso -1.7370, ottenuto {got}: il determinante entra con il valore assoluto, ln|a|\n"
        f"en: expected -1.7370, got {got}: the determinant enters with its absolute value, ln|a|"
    )


def test_density_integrates_to_one():
    """it: se il termine del determinante e' giusto la densita' integra a 1 (somma di Riemann su [-15, 15])
    en: if the determinant term is right the density integrates to 1 (Riemann sum on [-15, 15])"""
    layers = [(2.0, 1.0), (0.5, -1.0), (1.5, 0.2)]
    h = 0.01
    total = sum(math.exp(flow_log_prob(-15.0 + i * h, layers)) * h for i in range(int(30 / h) + 1))
    assert close(total, 1.0, 5e-3), (
        f"it: l'integrale della densita' vale {total}, non 1: controlla il termine del determinante\n"
        f"en: the integral of the density is {total}, not 1: check the determinant term"
    )
