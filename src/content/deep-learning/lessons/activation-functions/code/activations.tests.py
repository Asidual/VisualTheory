import numpy as np


def test_sigmoid_values():
    """it: sigma(0) = 0.5, sigma(2) = 0.8808 e funziona su array
    en: sigma(0) = 0.5, sigma(2) = 0.8808 and it works on arrays"""
    assert np.isclose(sigmoid(0.0), 0.5), (
        f"it: sigmoid(0) deve valere 0.5, ottenuto {sigmoid(0.0)}\n"
        f"en: sigmoid(0) must be 0.5, got {sigmoid(0.0)}"
    )
    out = sigmoid(np.array([2.0, -2.0]))
    assert np.allclose(out, [0.8807971, 0.1192029]), (
        f"it: sigmoid([2, -2]) deve dare [0.8808, 0.1192], ottenuto {out}\n"
        f"en: sigmoid([2, -2]) must give [0.8808, 0.1192], got {out}"
    )


def test_sigmoid_prime():
    """it: sigma'(0) = 0.25 e coincide con la differenza finita
    en: sigma'(0) = 0.25 and it matches the finite difference"""
    assert np.isclose(sigmoid_prime(0.0), 0.25), (
        f"it: sigmoid_prime(0) deve valere 0.25, ottenuto {sigmoid_prime(0.0)}\n"
        f"en: sigmoid_prime(0) must be 0.25, got {sigmoid_prime(0.0)}"
    )
    z, h = np.array([-3.0, -0.5, 1.2, 4.0]), 1e-6
    numeric = (sigmoid(z + h) - sigmoid(z - h)) / (2 * h)
    assert np.allclose(sigmoid_prime(z), numeric, atol=1e-6), (
        f"it: la derivata non coincide con la differenza finita: {sigmoid_prime(z)} contro {numeric}\n"
        f"en: the derivative does not match the finite difference: {sigmoid_prime(z)} versus {numeric}"
    )


def test_leaky_relu():
    """it: lascia passare z se positivo e riduce a alpha * z se negativo
    en: passes z through if positive and scales to alpha * z if negative"""
    out = leaky_relu(np.array([-3.0, 0.0, 2.5]))
    assert np.allclose(out, [-0.03, 0.0, 2.5]), (
        f"it: leaky_relu([-3, 0, 2.5]) deve dare [-0.03, 0, 2.5], ottenuto {out}\n"
        f"en: leaky_relu([-3, 0, 2.5]) must give [-0.03, 0, 2.5], got {out}"
    )
    out2 = leaky_relu(np.array([-2.0]), alpha=0.1)
    assert np.allclose(out2, [-0.2]), (
        f"it: con alpha = 0.1 e z = -2 atteso -0.2, ottenuto {out2}\n"
        f"en: with alpha = 0.1 and z = -2 expected -0.2, got {out2}"
    )


def test_softmax_values():
    """it: softmax([2, 1, 0]) = (0.665, 0.245, 0.090) e somma 1
    en: softmax([2, 1, 0]) = (0.665, 0.245, 0.090) and sums to 1"""
    p = softmax(np.array([2.0, 1.0, 0.0]))
    assert np.allclose(p, [0.6652410, 0.2447285, 0.0900306]), (
        f"it: softmax([2, 1, 0]) atteso [0.665, 0.245, 0.090], ottenuto {p}\n"
        f"en: softmax([2, 1, 0]) expected [0.665, 0.245, 0.090], got {p}"
    )
    assert np.isclose(np.sum(p), 1.0), (
        f"it: le probabilita devono sommare a 1, sommano a {np.sum(p)}\n"
        f"en: the probabilities must sum to 1, they sum to {np.sum(p)}"
    )


def test_softmax_is_stable():
    """it: non va in overflow con logit enormi (sottrai il massimo)
    en: it does not overflow with huge logits (subtract the maximum)"""
    p = softmax(np.array([1000.0, 1000.0, 0.0]))
    assert not np.any(np.isnan(p)), (
        "it: con logit 1000 compaiono NaN: sottrai il massimo prima di esponenziare\n"
        "en: NaN appear with logits of 1000: subtract the maximum before exponentiating"
    )
    assert np.allclose(p, [0.5, 0.5, 0.0]), (
        f"it: atteso [0.5, 0.5, 0], ottenuto {p}\n"
        f"en: expected [0.5, 0.5, 0], got {p}"
    )


def test_softmax_temperature():
    """it: con T = 0.25 il primo logit arriva a 0.982; con T grande tende all'uniforme
    en: with T = 0.25 the first logit reaches 0.982; with a large T it tends to uniform"""
    cold = softmax(np.array([2.0, 1.0, 0.0]), T=0.25)
    assert np.isclose(cold[0], 0.98169, atol=1e-4), (
        f"it: con T = 0.25 atteso p[0] = 0.982, ottenuto {cold[0]}\n"
        f"en: with T = 0.25 expected p[0] = 0.982, got {cold[0]}"
    )
    hot = softmax(np.array([2.0, 1.0, 0.0]), T=100.0)
    assert np.allclose(hot, 1 / 3, atol=0.01), (
        f"it: con T = 100 atteso circa 1/3 per ogni classe, ottenuto {hot}\n"
        f"en: with T = 100 expected about 1/3 per class, got {hot}"
    )


def test_softmax_rows():
    """it: su una matrice agisce su ogni riga (ultimo asse) e ogni riga somma 1
    en: on a matrix it acts on every row (last axis) and each row sums to 1"""
    z = np.array([[2.0, 1.0, 0.0], [0.0, 0.0, 0.0]])
    p = softmax(z)
    assert p.shape == (2, 3), (
        f"it: la forma deve restare (2, 3), invece e {p.shape}\n"
        f"en: the shape must stay (2, 3), it is {p.shape}"
    )
    assert np.allclose(np.sum(p, axis=-1), [1.0, 1.0]), (
        f"it: ogni riga deve sommare a 1, le somme sono {np.sum(p, axis=-1)}\n"
        f"en: each row must sum to 1, the sums are {np.sum(p, axis=-1)}"
    )
    assert np.allclose(p[1], 1 / 3), (
        f"it: la riga di zeri deve dare 1/3 ovunque, ottenuto {p[1]}\n"
        f"en: the row of zeros must give 1/3 everywhere, got {p[1]}"
    )
