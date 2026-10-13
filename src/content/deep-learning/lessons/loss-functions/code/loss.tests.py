import numpy as np


def test_softmax_values():
    """it: softmax([2, 1, 0]) = [0.665, 0.245, 0.090] e le probabilità sommano a 1
    en: softmax([2, 1, 0]) = [0.665, 0.245, 0.090] and the probabilities sum to 1"""
    p = np.asarray(softmax([2.0, 1.0, 0.0]), dtype=float)
    assert p.shape == (3,), (
        f"it: softmax deve restituire 3 probabilità, ne ha restituite {p.shape}\n"
        f"en: softmax must return 3 probabilities, it returned shape {p.shape}"
    )
    assert np.allclose(p, [0.66524096, 0.24472847, 0.09003057], atol=1e-6), (
        f"it: atteso [0.665, 0.245, 0.090], ottenuto {p}\n"
        f"en: expected [0.665, 0.245, 0.090], got {p}"
    )
    assert abs(p.sum() - 1.0) < 1e-9, (
        f"it: le probabilità devono sommare a 1, sommano a {p.sum()}\n"
        f"en: probabilities must sum to 1, they sum to {p.sum()}"
    )


def test_softmax_is_stable():
    """it: softmax([1000, 1000, 1000]) non produce nan e vale 1/3 per classe
    en: softmax([1000, 1000, 1000]) produces no nan and gives 1/3 per class"""
    p = np.asarray(softmax([1000.0, 1000.0, 1000.0]), dtype=float)
    assert np.all(np.isfinite(p)), (
        f"it: con logit enormi hai ottenuto {p}: sottrai prima il massimo\n"
        f"en: with huge logits you got {p}: subtract the maximum first"
    )
    assert np.allclose(p, [1 / 3, 1 / 3, 1 / 3]), (
        f"it: atteso (1/3, 1/3, 1/3), ottenuto {p}\n"
        f"en: expected (1/3, 1/3, 1/3), got {p}"
    )


def test_cross_entropy_values():
    """it: per i logit (2, 1, 0) la perdita vale 0.408 se la classe vera è la prima e 2.408 se è l'ultima
    en: for logits (2, 1, 0) the loss is 0.408 if the true class is the first and 2.408 if it is the last"""
    first = float(cross_entropy([2.0, 1.0, 0.0], 0))
    last = float(cross_entropy([2.0, 1.0, 0.0], 2))
    assert abs(first - 0.40760596) < 1e-6, (
        f"it: classe 0: atteso 0.408 (= -ln 0.665), ottenuto {first}\n"
        f"en: class 0: expected 0.408 (= -ln 0.665), got {first}"
    )
    assert abs(last - 2.40760596) < 1e-6, (
        f"it: classe 2: atteso 2.408, ottenuto {last}\n"
        f"en: class 2: expected 2.408, got {last}"
    )


def test_cross_entropy_uniform():
    """it: con logit uguali tra loro la perdita è ln 3 (il livello del caso), qualunque sia il loro valore
    en: with equal logits the loss is ln 3 (the chance level), whatever their value"""
    for level in (0.0, 5.0):
        value = float(cross_entropy([level, level, level], 1))
        assert abs(value - np.log(3)) < 1e-9, (
            f"it: con logit tutti uguali a {level} atteso ln 3 = 1.0986, ottenuto {value}\n"
            f"en: with all logits equal to {level} expected ln 3 = 1.0986, got {value}"
        )


def test_cross_entropy_is_stable():
    """it: con logit (1000, 0, 0) la perdita è 0 per la classe 0 e 1000 per la classe 1, senza inf né nan
    en: with logits (1000, 0, 0) the loss is 0 for class 0 and 1000 for class 1, with no inf or nan"""
    right = float(cross_entropy([1000.0, 0.0, 0.0], 0))
    wrong = float(cross_entropy([1000.0, 0.0, 0.0], 1))
    assert np.isfinite(right) and abs(right) < 1e-9, (
        f"it: classe giusta con logit enormi: atteso 0, ottenuto {right}\n"
        f"en: right class with huge logits: expected 0, got {right}"
    )
    assert np.isfinite(wrong) and abs(wrong - 1000.0) < 1e-6, (
        f"it: classe sbagliata: atteso 1000, ottenuto {wrong}. Calcolare -log(softmax) dà inf: usa ln(sum exp(z)) - z[c] con il trucco del massimo\n"
        f"en: wrong class: expected 1000, got {wrong}. Computing -log(softmax) gives inf: use ln(sum exp(z)) - z[c] with the max trick"
    )


def test_gradient_values():
    """it: il gradiente è p - onehot e somma a zero
    en: the gradient is p - onehot and sums to zero"""
    g = np.asarray(cross_entropy_grad([2.0, 1.0, 0.0], 0), dtype=float)
    assert g.shape == (3,), (
        f"it: servono 3 componenti, ottenute {g.shape}\n"
        f"en: expected 3 components, got shape {g.shape}"
    )
    assert np.allclose(g, [-0.33475904, 0.24472847, 0.09003057], atol=1e-6), (
        f"it: atteso (-0.335, 0.245, 0.090), ottenuto {g}\n"
        f"en: expected (-0.335, 0.245, 0.090), got {g}"
    )
    assert abs(g.sum()) < 1e-9, (
        f"it: le componenti devono sommare a 0, sommano a {g.sum()}\n"
        f"en: the components must sum to 0, they sum to {g.sum()}"
    )


def test_gradient_matches_finite_differences():
    """it: il gradiente coincide con la derivata numerica della tua cross_entropy
    en: the gradient matches the numerical derivative of your cross_entropy"""
    z = np.array([0.4, -1.2, 2.1])
    c = 1
    g = np.asarray(cross_entropy_grad(z, c), dtype=float)
    h = 1e-6
    for k in range(3):
        up, down = z.copy(), z.copy()
        up[k] += h
        down[k] -= h
        numeric = (float(cross_entropy(up, c)) - float(cross_entropy(down, c))) / (2 * h)
        assert abs(g[k] - numeric) < 1e-5, (
            f"it: componente {k}: gradiente {g[k]:.6f}, derivata numerica {numeric:.6f}\n"
            f"en: component {k}: gradient {g[k]:.6f}, numerical derivative {numeric:.6f}"
        )
