import numpy as np


def close(a, b, tol=1e-9):
    return np.allclose(np.asarray(a, dtype=float), np.asarray(b, dtype=float), atol=tol)


def test_fgsm_uses_the_sign():
    """it: FGSM sposta ogni pixel di esattamente eps nella direzione del segno del gradiente, qualunque sia la sua grandezza
    en: FGSM moves every pixel by exactly eps along the sign of the gradient, whatever its size"""
    got = fgsm(np.array([0.5, 0.5, 0.5]), np.array([3.0, -0.2, 0.0]), 0.1)
    want = [0.6, 0.4, 0.5]
    assert close(got, want), (
        f"it: atteso {want}, ottenuto {got}. Hai usato il gradiente invece del suo segno?\n"
        f"en: expected {want}, got {got}. Did you use the gradient instead of its sign?"
    )


def test_fgsm_goes_uphill():
    """it: il passo SALE lungo la loss: con gradiente positivo il pixel aumenta
    en: the step goes UP the loss: with a positive gradient the pixel increases"""
    got = fgsm(np.array([0.5]), np.array([2.0]), 0.1)
    assert got[0] > 0.5, (
        f"it: con gradiente positivo il pixel deve aumentare, invece vale {got[0]}. Il segno è sbagliato (stai scendendo)?\n"
        f"en: with a positive gradient the pixel must increase, it is {got[0]}. Is the sign wrong (are you going downhill)?"
    )


def test_fgsm_clips():
    """it: i pixel restano in [0, 1]
    en: the pixels stay in [0, 1]"""
    got = fgsm(np.array([0.95, 0.02, 0.5]), np.array([1.0, -1.0, 1.0]), 0.1)
    want = [1.0, 0.0, 0.6]
    assert close(got, want), (
        f"it: atteso {want}, ottenuto {got}. Manca il taglio a [0, 1]?\n"
        f"en: expected {want}, got {got}. Is the clipping to [0, 1] missing?"
    )


def test_fgsm_does_not_change_the_input():
    """it: x non viene modificato sul posto
    en: x is not modified in place"""
    x = np.array([0.5, 0.5])
    fgsm(x, np.array([1.0, -1.0]), 0.1)
    assert close(x, [0.5, 0.5]), (
        f"it: l'immagine di partenza è cambiata in {x}: lavora su una copia\n"
        f"en: the original image changed to {x}: work on a copy"
    )


def test_project_is_around_the_original():
    """it: la palla è centrata sull'originale x, non su x_adv
    en: the ball is centered on the original x, not on x_adv"""
    got = project_linf(np.array([0.9, 0.5, 0.1]), np.array([0.5, 0.5, 0.5]), 0.1)
    want = [0.6, 0.5, 0.4]
    assert close(got, want), (
        f"it: atteso {want}, ottenuto {got}. Stai proiettando attorno a x_adv invece che attorno a x?\n"
        f"en: expected {want}, got {got}. Are you projecting around x_adv instead of around x?"
    )


def test_project_then_clip():
    """it: l'esempio svolto a mano: (1.10, 0.20, -0.15) attorno a (0.95, 0.40, 0.02) con eps = 0.1 diventa (1, 0.3, 0)
    en: the hand-worked example: (1.10, 0.20, -0.15) around (0.95, 0.40, 0.02) with eps = 0.1 becomes (1, 0.3, 0)"""
    got = project_linf(np.array([1.10, 0.20, -0.15]), np.array([0.95, 0.40, 0.02]), 0.1)
    want = [1.0, 0.3, 0.0]
    assert close(got, want), (
        f"it: atteso {want}, ottenuto {got}. Servono sia la proiezione sulla palla sia il taglio a [0, 1]\n"
        f"en: expected {want}, got {got}. You need both the projection onto the ball and the clipping to [0, 1]"
    )


def test_project_keeps_points_inside():
    """it: un punto già dentro la palla non si muove
    en: a point that is already inside the ball does not move"""
    got = project_linf(np.array([0.52, 0.47]), np.array([0.5, 0.5]), 0.1)
    assert close(got, [0.52, 0.47]), (
        f"it: atteso [0.52, 0.47], ottenuto {got}\n"
        f"en: expected [0.52, 0.47], got {got}"
    )


def test_one_pgd_step_stays_in_the_ball():
    """it: un passo di PGD con alpha > eps esce dalla palla e la proiezione lo riporta dentro
    en: a PGD step with alpha > eps leaves the ball and the projection brings it back"""
    x = np.array([0.7, 0.2, 0.9])
    stepped = fgsm(x, np.array([-2.0, 1.5, -1.0]), 0.25)
    got = project_linf(stepped, x, 0.1)
    want = [0.6, 0.3, 0.8]
    assert close(got, want), (
        f"it: atteso {want}, ottenuto {got}\n"
        f"en: expected {want}, got {got}"
    )
    assert np.max(np.abs(got - x)) <= 0.1 + 1e-12, (
        f"it: la norma L-infinito della modifica supera eps: {np.max(np.abs(got - x))}\n"
        f"en: the L-infinity norm of the change exceeds eps: {np.max(np.abs(got - x))}"
    )
