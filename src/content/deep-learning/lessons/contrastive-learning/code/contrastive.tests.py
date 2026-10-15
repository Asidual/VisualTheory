import numpy as np


def _z4():
    ang = np.radians([0, 90, 20, 100])
    return np.stack([np.cos(ang), np.sin(ang)], axis=1)


def test_info_nce_value():
    """it: riga (0.9, 0.5, 0.1, -0.3) con il positivo in testa: 0.8841 con tau = 1 e 0.0185 con tau = 0.1
    en: row (0.9, 0.5, 0.1, -0.3) with the positive first: 0.8841 with tau = 1 and 0.0185 with tau = 0.1"""
    row = [0.9, 0.5, 0.1, -0.3]
    a = info_nce(row, 0, 1.0)
    b = info_nce(row, 0, 0.1)
    assert abs(a - 0.8841159) < 1e-5, (
        f"it: con tau = 1 atteso 0.8841, ottenuto {a}\n"
        f"en: expected 0.8841 with tau = 1, got {a}"
    )
    assert abs(b - 0.0184853) < 1e-5, (
        f"it: con tau = 0.1 atteso 0.0185, ottenuto {b}: stai dividendo per la temperatura?\n"
        f"en: expected 0.0185 with tau = 0.1, got {b}: are you dividing by the temperature?"
    )


def test_info_nce_depends_on_the_temperature():
    """it: la temperatura cambia il risultato: tau = 1 e tau = 0.1 non possono dare la stessa loss
    en: the temperature changes the result: tau = 1 and tau = 0.1 cannot give the same loss"""
    row = [0.9, 0.5, 0.1, -0.3]
    assert abs(info_nce(row, 0, 1.0) - info_nce(row, 0, 0.1)) > 0.5, (
        "it: la loss non dipende da tau: dividi le somiglianze per tau prima della softmax\n"
        "en: the loss does not depend on tau: divide the similarities by tau before the softmax"
    )


def test_info_nce_positive_anywhere():
    """it: il positivo può stare in qualsiasi posizione della riga
    en: the positive can be at any position of the row"""
    row = [0.1, 0.9, 0.5, -0.3]
    got = info_nce(row, 1, 1.0)
    assert abs(got - 0.8841159) < 1e-5, (
        f"it: con il positivo all'indice 1 atteso 0.8841, ottenuto {got}: usa l'indice pos, non lo 0\n"
        f"en: with the positive at index 1 expected 0.8841, got {got}: use the index pos, not 0"
    )


def test_info_nce_small_tau_is_stable():
    """it: con tau = 0.001 e somiglianze di segno opposto non deve esserci overflow
    en: with tau = 0.001 and similarities of opposite sign there must be no overflow"""
    with np.errstate(all="ignore"):
        hard = info_nce([1.0, -1.0], 1, 0.001)
        easy = info_nce([1.0, -1.0], 0, 0.001)
    assert np.isfinite(hard) and abs(hard - 2000.0) < 1e-6, (
        f"it: atteso 2000 (= 2 / tau), ottenuto {hard}: sottrai il massimo prima di esponenziare\n"
        f"en: expected 2000 (= 2 / tau), got {hard}: subtract the maximum before exponentiating"
    )
    assert np.isfinite(easy) and abs(easy) < 1e-9, (
        f"it: il positivo è già il più simile: atteso 0, ottenuto {easy}\n"
        f"en: the positive is already the most similar: expected 0, got {easy}"
    )


def test_clip_loss_value():
    """it: matrice 2x2 [[0.9, 0.3], [0.5, 0.6]] con tau = 0.5: loss simmetrica 0.4175
    en: 2x2 matrix [[0.9, 0.3], [0.5, 0.6]] with tau = 0.5: symmetric loss 0.4175"""
    s = np.array([[0.9, 0.3], [0.5, 0.6]])
    got = clip_loss(s, 0.5)
    assert abs(got - 0.4175025) < 1e-5, (
        f"it: atteso 0.4175 (media di righe 0.4307 e colonne 0.4043), ottenuto {got}\n"
        f"en: expected 0.4175 (mean of rows 0.4307 and columns 0.4043), got {got}"
    )


def test_clip_loss_uses_both_directions():
    """it: la trasposta scambia righe e colonne: la loss simmetrica non cambia, quella solo-righe sì
    en: the transpose swaps rows and columns: the symmetric loss does not change, the rows-only one does"""
    s = np.array([[0.9, 0.3], [0.5, 0.6]])
    a = clip_loss(s, 0.5)
    b = clip_loss(s.T, 0.5)
    assert abs(a - b) < 1e-9, (
        f"it: clip_loss(S) = {a} ma clip_loss(S.T) = {b}: stai usando una sola direzione, servono righe e colonne\n"
        f"en: clip_loss(S) = {a} but clip_loss(S.T) = {b}: you are using one direction only, you need rows and columns"
    )


def test_clip_loss_small_tau_is_stable():
    """it: con tau = 0.001 il risultato è finito
    en: with tau = 0.001 the result is finite"""
    s = np.array([[0.2, 0.9], [0.8, 0.1]])
    with np.errstate(all="ignore"):
        got = clip_loss(s, 0.001)
    assert np.isfinite(got), (
        f"it: ottenuto {got}: usa il trucco del massimo anche qui (basta riusare info_nce)\n"
        f"en: got {got}: use the max trick here too (just reuse info_nce)"
    )


def test_nt_xent_value():
    """it: 4 viste a 0, 90, 20, 100 gradi (N = 2), tau = 0.5: 0.3141, con il denominatore senza auto-similarità
    en: 4 views at 0, 90, 20, 100 degrees (N = 2), tau = 0.5: 0.3141, with the denominator without self-similarity"""
    got = nt_xent(_z4(), 0.5)
    assert abs(got - 0.3141353) < 1e-5, (
        f"it: atteso 0.3141, ottenuto {got}. Se ottieni circa 0.8959 hai incluso la somiglianza della vista con sé stessa\n"
        f"en: expected 0.3141, got {got}. If you get about 0.8959 you included the view's similarity with itself"
    )


def test_nt_xent_normalizes():
    """it: allungare i vettori non cambia il risultato, perché le righe vengono normalizzate
    en: stretching the vectors does not change the result, because the rows are normalized"""
    z = _z4()
    got = nt_xent(z * np.array([[3.0], [0.5], [2.0], [7.0]]), 0.5)
    assert abs(got - 0.3141353) < 1e-5, (
        f"it: con vettori di lunghezze diverse ottenuto {got}: normalizza le righe prima di calcolare le somiglianze\n"
        f"en: with vectors of different lengths got {got}: normalize the rows before computing the similarities"
    )
