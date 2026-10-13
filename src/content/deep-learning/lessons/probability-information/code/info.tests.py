import math

import numpy as np

SENSOR = [0.5, 0.25, 0.125, 0.125]
UNIFORM4 = [0.25, 0.25, 0.25, 0.25]


def test_entropy_fair_coin():
    """it: una moneta equa ha entropia 1 bit
    en: a fair coin has entropy 1 bit"""
    got = entropy([0.5, 0.5])
    assert abs(got - 1.0) < 1e-9, (
        f"it: entropy([0.5, 0.5]) deve valere 1, ho ottenuto {got}\n"
        f"en: entropy([0.5, 0.5]) should be 1, got {got}"
    )


def test_entropy_biased_coin():
    """it: la moneta (0.9, 0.1) ha entropia 0.469 bit
    en: the coin (0.9, 0.1) has entropy 0.469 bits"""
    got = entropy([0.9, 0.1])
    assert abs(got - 0.469) < 1e-3, (
        f"it: atteso 0.469 (= 0.9*0.152 + 0.1*3.322), ottenuto {got}\n"
        f"en: expected 0.469 (= 0.9*0.152 + 0.1*3.322), got {got}"
    )


def test_entropy_ignores_impossible_outcomes():
    """it: un esito con probabilità 0 non cambia l'entropia e non produce nan
    en: an outcome with probability 0 does not change the entropy and gives no nan"""
    got = entropy([0.5, 0.5, 0.0])
    assert math.isfinite(got), (
        f"it: con p_i = 0 l'entropia deve restare finita, ho ottenuto {got}: ricorda 0 log 0 = 0\n"
        f"en: with p_i = 0 the entropy must stay finite, got {got}: remember 0 log 0 = 0"
    )
    assert abs(got - 1.0) < 1e-9, (
        f"it: atteso 1, ottenuto {got}\n"
        f"en: expected 1, got {got}"
    )
    assert abs(entropy([1.0, 0.0])) < 1e-12, (
        f"it: un esito certo ha entropia 0, ottenuto {entropy([1.0, 0.0])}\n"
        f"en: a certain outcome has entropy 0, got {entropy([1.0, 0.0])}"
    )


def test_entropy_of_the_sensor():
    """it: la distribuzione (1/2, 1/4, 1/8, 1/8) ha entropia 1.75 bit
    en: the distribution (1/2, 1/4, 1/8, 1/8) has entropy 1.75 bits"""
    got = entropy(SENSOR)
    assert abs(got - 1.75) < 1e-9, (
        f"it: atteso 1.75, ottenuto {got}\n"
        f"en: expected 1.75, got {got}"
    )


def test_cross_entropy_uniform_model():
    """it: contro il modello uniforme a 4 esiti l'entropia incrociata vale 2 bit
    en: against the uniform 4-outcome model the cross-entropy is 2 bits"""
    got = cross_entropy(SENSOR, UNIFORM4)
    assert abs(got - 2.0) < 1e-9, (
        f"it: atteso 2 (= log2 4), ottenuto {got}\n"
        f"en: expected 2 (= log2 4), got {got}"
    )


def test_cross_entropy_of_p_with_itself_is_entropy():
    """it: H(p, p) coincide con H(p)
    en: H(p, p) equals H(p)"""
    got = cross_entropy(SENSOR, SENSOR)
    assert abs(got - 1.75) < 1e-9, (
        f"it: H(p, p) deve valere H(p) = 1.75, ottenuto {got}\n"
        f"en: H(p, p) should equal H(p) = 1.75, got {got}"
    )


def test_cross_entropy_impossible_outcomes():
    """it: p_i = 0 non conta mai; q_i = 0 con p_i > 0 dà infinito
    en: p_i = 0 never counts; q_i = 0 with p_i > 0 gives infinity"""
    zero_in_p = cross_entropy([1.0, 0.0], [0.5, 0.5])
    assert math.isfinite(zero_in_p) and abs(zero_in_p - 1.0) < 1e-9, (
        f"it: con p = (1, 0) e q = (0.5, 0.5) atteso 1, ottenuto {zero_in_p}\n"
        f"en: with p = (1, 0) and q = (0.5, 0.5) expected 1, got {zero_in_p}"
    )
    both_zero = cross_entropy([0.5, 0.5, 0.0], [0.5, 0.5, 0.0])
    assert math.isfinite(both_zero) and abs(both_zero - 1.0) < 1e-9, (
        f"it: se p_i = q_i = 0 il termine vale 0, ottenuto {both_zero}\n"
        f"en: if p_i = q_i = 0 the term is 0, got {both_zero}"
    )
    excluded = cross_entropy([0.5, 0.5], [1.0, 0.0])
    assert excluded == float("inf"), (
        f"it: se q esclude un esito possibile l'entropia incrociata è inf, ottenuto {excluded}\n"
        f"en: if q rules out a possible outcome the cross-entropy is inf, got {excluded}"
    )


def test_kl_values():
    """it: D(p || q) = H(p, q) - H(p), nulla solo se q = p
    en: D(p || q) = H(p, q) - H(p), zero only when q = p"""
    got = kl_divergence(SENSOR, UNIFORM4)
    assert abs(got - 0.25) < 1e-9, (
        f"it: atteso 0.25 (= 2 - 1.75), ottenuto {got}\n"
        f"en: expected 0.25 (= 2 - 1.75), got {got}"
    )
    same = kl_divergence(SENSOR, SENSOR)
    assert abs(same) < 1e-9, (
        f"it: con q = p la divergenza deve essere 0, ottenuto {same}\n"
        f"en: with q = p the divergence must be 0, got {same}"
    )


def test_kl_is_not_symmetric():
    """it: D(P || Q) e D(Q || P) sono diversi: 0.531 e 0.737 bit
    en: D(P || Q) and D(Q || P) differ: 0.531 and 0.737 bits"""
    forward = kl_divergence([0.9, 0.1], [0.5, 0.5])
    backward = kl_divergence([0.5, 0.5], [0.9, 0.1])
    assert abs(forward - 0.531) < 1e-3, (
        f"it: D((0.9, 0.1) || (0.5, 0.5)) atteso 0.531, ottenuto {forward}\n"
        f"en: D((0.9, 0.1) || (0.5, 0.5)) expected 0.531, got {forward}"
    )
    assert abs(backward - 0.737) < 1e-3, (
        f"it: D((0.5, 0.5) || (0.9, 0.1)) atteso 0.737, ottenuto {backward}\n"
        f"en: D((0.5, 0.5) || (0.9, 0.1)) expected 0.737, got {backward}"
    )


def test_kl_infinite_in_one_direction_only():
    """it: se q esclude un esito possibile D(p || q) = inf, ma D(q || p) può essere finita
    en: if q rules out a possible outcome D(p || q) = inf, but D(q || p) can be finite"""
    forward = kl_divergence([0.5, 0.5], [1.0, 0.0])
    backward = kl_divergence([1.0, 0.0], [0.5, 0.5])
    assert forward == float("inf"), (
        f"it: D((0.5, 0.5) || (1, 0)) deve essere inf, ottenuto {forward}\n"
        f"en: D((0.5, 0.5) || (1, 0)) should be inf, got {forward}"
    )
    assert abs(backward - 1.0) < 1e-9, (
        f"it: D((1, 0) || (0.5, 0.5)) atteso 1 bit, ottenuto {backward}\n"
        f"en: D((1, 0) || (0.5, 0.5)) expected 1 bit, got {backward}"
    )
