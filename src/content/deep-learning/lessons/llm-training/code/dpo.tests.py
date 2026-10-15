import math

import numpy as np


def test_equal_to_reference_gives_ln2():
    """it: se la politica coincide con il riferimento il margine e' 0 e la loss vale ln 2
    en: if the policy equals the reference the margin is 0 and the loss is ln 2"""
    value = dpo_loss(-1.0, -2.0, -1.0, -2.0, 0.5)
    assert abs(value - math.log(2)) < 1e-9, (
        f"it: atteso ln 2 = 0.6931, ottenuto {value}\n"
        f"en: expected ln 2 = 0.6931, got {value}"
    )


def test_reference_value():
    """it: con beta = 0.5 il margine e' 0.5 * (0.3 + 0.5) = 0.4 e la loss vale 0.5130
    en: with beta = 0.5 the margin is 0.5 * (0.3 + 0.5) = 0.4 and the loss is 0.5130"""
    value = dpo_loss(-1.2, -2.5, -1.5, -2.0, 0.5)
    assert abs(value - 0.5130152524) < 1e-6, (
        f"it: atteso 0.5130, ottenuto {value}. Controlla il segno e il riferimento\n"
        f"en: expected 0.5130, got {value}. Check the sign and the reference"
    )


def test_winner_and_loser_are_not_swapped():
    """it: alzare la risposta preferita abbassa la loss sotto ln 2; scambiarle la alza sopra ln 2
    en: raising the preferred answer lowers the loss below ln 2; swapping them raises it above ln 2"""
    good = dpo_loss(-0.5, -3.0, -1.0, -2.0, 1.0)
    bad = dpo_loss(-3.0, -0.5, -2.0, -1.0, 1.0)
    assert good < math.log(2) < bad, (
        f"it: con la preferita in rialzo la loss deve essere < ln 2 (ottenuto {good}) e con le risposte scambiate > ln 2 (ottenuto {bad})\n"
        f"en: with the winner raised the loss must be < ln 2 (got {good}) and with the answers swapped > ln 2 (got {bad})"
    )


def test_uses_the_reference_model():
    """it: stesse log-probabilita' della politica ma riferimenti diversi danno loss diverse
    en: same policy log-probabilities but different references give different losses"""
    a = dpo_loss(-1.0, -2.0, -1.0, -2.0, 1.0)
    b = dpo_loss(-1.0, -2.0, -2.0, -1.0, 1.0)
    assert abs(a - b) > 0.1, (
        f"it: la loss non dipende dal modello di riferimento ({a} contro {b}): hai dimenticato ref_w e ref_l?\n"
        f"en: the loss does not depend on the reference model ({a} vs {b}): did you forget ref_w and ref_l?"
    )


def test_beta_multiplies_the_margin():
    """it: beta moltiplica il margine: con beta = 1 e margine 0.8 la loss vale 0.3711
    en: beta multiplies the margin: with beta = 1 and margin 0.8 the loss is 0.3711"""
    value = dpo_loss(-1.2, -2.5, -1.5, -2.0, 1.0)
    assert abs(value - 0.3711007) < 1e-6, (
        f"it: atteso 0.3711, ottenuto {value}\n"
        f"en: expected 0.3711, got {value}"
    )


def test_large_margins_are_stable():
    """it: con margini enormi la loss resta finita (log(1 + exp(x)) instabile va in overflow)
    en: with huge margins the loss stays finite (a naive log(1 + exp(x)) overflows)"""
    wrong = dpo_loss(-2000.0, 0.0, 0.0, 0.0, 1.0)
    right = dpo_loss(0.0, -2000.0, 0.0, 0.0, 1.0)
    assert math.isfinite(wrong) and abs(wrong - 2000.0) < 1e-6, (
        f"it: con margine -2000 atteso 2000, ottenuto {wrong}\n"
        f"en: with margin -2000 expected 2000, got {wrong}"
    )
    assert math.isfinite(right) and abs(right) < 1e-9, (
        f"it: con margine +2000 atteso 0, ottenuto {right}\n"
        f"en: with margin +2000 expected 0, got {right}"
    )


def test_optimal_policy_formula():
    """it: con riferimento uniforme su due risposte e ricompense 1 e 0 si ottiene (e/(1+e), 1/(1+e))
    en: with a uniform reference over two answers and rewards 1 and 0 you get (e/(1+e), 1/(1+e))"""
    p = optimal_policy([0.5, 0.5], [1.0, 0.0], 1.0)
    expected = [math.e / (1 + math.e), 1 / (1 + math.e)]
    assert np.allclose(p, expected, atol=1e-9), (
        f"it: atteso {expected}, ottenuto {list(p)}\n"
        f"en: expected {expected}, got {list(p)}"
    )


def test_optimal_policy_is_normalized():
    """it: le probabilita' sommano a 1
    en: the probabilities sum to 1"""
    p = optimal_policy([0.6, 0.3, 0.1], [2.0, 0.5, -1.0], 0.7)
    assert abs(float(np.sum(p)) - 1.0) < 1e-9, (
        f"it: la somma vale {float(np.sum(p))}, non 1: hai normalizzato dividendo per Z?\n"
        f"en: the sum is {float(np.sum(p))}, not 1: did you normalize by dividing by Z?"
    )


def test_optimal_policy_uses_the_reference():
    """it: con ricompense uguali l'ottimo coincide con il riferimento
    en: with equal rewards the optimum equals the reference"""
    ref = [0.7, 0.2, 0.1]
    p = optimal_policy(ref, [3.0, 3.0, 3.0], 0.5)
    assert np.allclose(p, ref, atol=1e-9), (
        f"it: con ricompense tutte uguali atteso {ref}, ottenuto {list(p)}: hai dimenticato il fattore ref(y)?\n"
        f"en: with all rewards equal expected {ref}, got {list(p)}: did you forget the factor ref(y)?"
    )


def test_beta_limits():
    """it: beta grande tende al riferimento, beta piccolo concentra sulla ricompensa massima
    en: a large beta tends to the reference, a small beta concentrates on the highest reward"""
    ref = [0.6, 0.3, 0.1]
    rewards = [0.0, 1.0, 2.0]
    large = optimal_policy(ref, rewards, 1000.0)
    small = optimal_policy(ref, rewards, 0.01)
    assert np.allclose(large, ref, atol=1e-2), (
        f"it: con beta = 1000 atteso circa {ref}, ottenuto {list(large)}\n"
        f"en: with beta = 1000 expected about {ref}, got {list(large)}"
    )
    assert small[2] > 0.999, (
        f"it: con beta = 0.01 la terza risposta (ricompensa massima) deve avere circa tutta la probabilita', ottenuto {list(small)}\n"
        f"en: with beta = 0.01 the third answer (highest reward) must get almost all the probability, got {list(small)}"
    )


def test_optimal_policy_is_stable_for_large_rewards():
    """it: con ricompense molto grandi non ci sono overflow (sottrai il massimo prima di exp)
    en: with very large rewards there is no overflow (subtract the maximum before exp)"""
    p = optimal_policy([0.5, 0.5], [1000.0, 0.0], 1.0)
    assert np.all(np.isfinite(p)) and abs(p[0] - 1.0) < 1e-9, (
        f"it: atteso (1, 0), ottenuto {list(p)}\n"
        f"en: expected (1, 0), got {list(p)}"
    )
