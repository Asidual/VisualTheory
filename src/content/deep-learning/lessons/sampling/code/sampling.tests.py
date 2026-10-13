import numpy as np

Z3 = [2.0, 1.0, 0.0]
Z4 = [3.0, 2.0, 1.0, 0.0]
LOG_P = np.log([0.5, 0.3, 0.15, 0.05])  # softmax(LOG_P) = (0.5, 0.3, 0.15, 0.05)


def test_plain_softmax():
    """it: con T = 1 e senza filtri è la softmax dei logit
    en: with T = 1 and no filters it is the softmax of the logits"""
    p = next_token_probs(Z3)
    assert np.allclose(p, [0.6652, 0.2447, 0.0900], atol=1e-3), (
        f"it: attesi (0.665, 0.245, 0.090), ottenuti {np.round(p, 3)}\n"
        f"en: expected (0.665, 0.245, 0.090), got {np.round(p, 3)}"
    )


def test_temperature():
    """it: T = 0.5 allarga le differenze, T = 2 le riduce
    en: T = 0.5 widens the differences, T = 2 shrinks them"""
    cold = next_token_probs(Z3, temperature=0.5)
    assert np.allclose(cold, [0.8668, 0.1173, 0.0159], atol=1e-3), (
        f"it: con T = 0.5 attesi (0.867, 0.117, 0.016), ottenuti {np.round(cold, 3)}: hai diviso i logit per T?\n"
        f"en: with T = 0.5 expected (0.867, 0.117, 0.016), got {np.round(cold, 3)}: did you divide the logits by T?"
    )
    hot = next_token_probs(Z3, temperature=2.0)
    assert np.allclose(hot, [0.5065, 0.3072, 0.1863], atol=1e-3), (
        f"it: con T = 2 attesi (0.507, 0.307, 0.186), ottenuti {np.round(hot, 3)}\n"
        f"en: with T = 2 expected (0.507, 0.307, 0.186), got {np.round(hot, 3)}"
    )


def test_greedy():
    """it: T = 0 dà un vettore one-hot sul logit massimo (e nessuna divisione per zero)
    en: T = 0 gives a one-hot vector on the largest logit (and no division by zero)"""
    p = next_token_probs([1.0, 3.0, 2.0], temperature=0)
    assert np.allclose(p, [0.0, 1.0, 0.0]), (
        f"it: con T = 0 atteso (0, 1, 0), ottenuto {p}\n"
        f"en: with T = 0 expected (0, 1, 0), got {p}"
    )


def test_top_k():
    """it: top-k tiene i k token più probabili e rinormalizza
    en: top-k keeps the k most likely tokens and renormalizes"""
    p = next_token_probs(LOG_P, top_k=2)
    assert np.allclose(p, [0.625, 0.375, 0.0, 0.0], atol=1e-6), (
        f"it: con k = 2 attesi (0.625, 0.375, 0, 0), ottenuti {np.round(p, 4)}\n"
        f"en: with k = 2 expected (0.625, 0.375, 0, 0), got {np.round(p, 4)}"
    )


def test_top_p():
    """it: top-p tiene il più piccolo insieme con probabilità cumulata >= p
    en: top-p keeps the smallest set with cumulative probability >= p"""
    p = next_token_probs(LOG_P, top_p=0.7)
    assert np.allclose(p, [0.625, 0.375, 0.0, 0.0], atol=1e-6), (
        f"it: con p = 0.7 (cumulata 0.5, 0.8) attesi (0.625, 0.375, 0, 0), ottenuti {np.round(p, 4)}\n"
        f"en: with p = 0.7 (cumulative 0.5, 0.8) expected (0.625, 0.375, 0, 0), got {np.round(p, 4)}"
    )
    p = next_token_probs(LOG_P, top_p=0.01)
    assert np.allclose(p, [1.0, 0.0, 0.0, 0.0]), (
        f"it: anche con p minuscolo resta almeno il token più probabile: atteso (1, 0, 0, 0), ottenuto {np.round(p, 4)}\n"
        f"en: even a tiny p keeps at least the most likely token: expected (1, 0, 0, 0), got {np.round(p, 4)}"
    )
    p = next_token_probs(LOG_P, top_p=1.0)
    assert np.allclose(p, [0.5, 0.3, 0.15, 0.05], atol=1e-6), (
        f"it: p = 1 non toglie nulla: attesi (0.5, 0.3, 0.15, 0.05), ottenuti {np.round(p, 4)}\n"
        f"en: p = 1 removes nothing: expected (0.5, 0.3, 0.15, 0.05), got {np.round(p, 4)}"
    )


def test_distribution_sums_to_one():
    """it: il risultato è sempre una distribuzione (non negativa, somma 1)
    en: the result is always a distribution (non-negative, sums to 1)"""
    for t in (0, 0.3, 1.0, 2.0):
        for k in (None, 1, 3):
            for p in (None, 0.3, 0.9):
                out = next_token_probs(Z4, temperature=t, top_k=k, top_p=p)
                assert np.all(out >= 0) and np.isclose(out.sum(), 1.0), (
                    f"it: con T={t}, k={k}, p={p} la somma è {out.sum():.4f}: manca una rinormalizzazione?\n"
                    f"en: with T={t}, k={k}, p={p} the sum is {out.sum():.4f}: is a renormalization missing?"
                )


def test_temperature_is_applied_before_top_p():
    """it: la temperatura si applica prima di top-p, quindi T più alta allarga il nucleo
    en: temperature is applied before top-p, so a higher T enlarges the nucleus"""
    cool = next_token_probs(Z4, temperature=1.0, top_p=0.8)
    hot = next_token_probs(Z4, temperature=2.0, top_p=0.8)
    assert np.count_nonzero(cool) == 2, (
        f"it: a T = 1 con p = 0.8 servono 2 token (cumulata 0.644, 0.881), ne trovo {np.count_nonzero(cool)}\n"
        f"en: at T = 1 with p = 0.8 two tokens are needed (cumulative 0.644, 0.881), found {np.count_nonzero(cool)}"
    )
    assert np.count_nonzero(hot) == 3, (
        f"it: a T = 2 con p = 0.8 servono 3 token (cumulata 0.455, 0.731, 0.899), ne trovo {np.count_nonzero(hot)}\n"
        f"en: at T = 2 with p = 0.8 three tokens are needed (cumulative 0.455, 0.731, 0.899), found {np.count_nonzero(hot)}"
    )


def test_numerically_stable():
    """it: con logit enormi non compaiono inf o nan
    en: huge logits must not give inf or nan"""
    p = next_token_probs([1000.0, 999.0, 0.0], temperature=0.5, top_p=0.9)
    assert np.all(np.isfinite(p)) and np.isclose(p.sum(), 1.0), (
        "it: trovati inf/nan: sottrai il massimo dei logit prima di exp (la softmax fornita lo fa già)\n"
        "en: found inf/nan: subtract the maximum logit before exp (the provided softmax already does it)"
    )
