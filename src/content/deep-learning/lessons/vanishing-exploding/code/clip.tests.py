import numpy as np


def global_norm(arrays):
    return float(np.sqrt(sum(np.sum(a**2) for a in arrays)))


def test_returns_the_norm_before_clipping():
    """it: il secondo valore restituito è la norma totale prima del clipping (500)
    en: the second returned value is the total norm before clipping (500)"""
    grads = [np.array([300.0, 0.0]), np.array([0.0, 400.0])]
    _, total = clip_global_norm(grads, 5.0)
    assert np.isclose(total, 500.0), (
        f"it: atteso 500 = sqrt(300^2 + 400^2), ottenuto {total}\n"
        f"en: expected 500 = sqrt(300^2 + 400^2), got {total}"
    )


def test_caps_the_total_norm():
    """it: con norma 500 e soglia 5 i gradienti diventano 3 e 4 (norma totale 5)
    en: with norm 500 and threshold 5 the gradients become 3 and 4 (total norm 5)"""
    grads = [np.array([300.0, 0.0]), np.array([0.0, 400.0])]
    clipped, _ = clip_global_norm(grads, 5.0)
    assert np.isclose(global_norm(clipped), 5.0), (
        f"it: la norma dopo il clipping deve essere 5, invece è {global_norm(clipped)}\n"
        f"en: the norm after clipping must be 5, got {global_norm(clipped)}"
    )
    assert np.allclose(clipped[0], [3.0, 0.0]) and np.allclose(clipped[1], [0.0, 4.0]), (
        f"it: attesi [3, 0] e [0, 4] (fattore 5/500 = 0.01), ottenuti {clipped}\n"
        f"en: expected [3, 0] and [0, 4] (factor 5/500 = 0.01), got {clipped}"
    )


def test_leaves_small_gradients_alone():
    """it: se la norma è sotto la soglia i gradienti non cambiano (il clipping non li ingrandisce)
    en: if the norm is below the threshold the gradients are unchanged (clipping never scales up)"""
    grads = [np.array([0.3, 0.0]), np.array([0.0, 0.4])]
    clipped, total = clip_global_norm(grads, 5.0)
    assert np.isclose(total, 0.5) and np.allclose(clipped[0], grads[0]) and np.allclose(clipped[1], grads[1]), (
        f"it: con norma 0.5 < 5 i gradienti devono restare uguali, ottenuti {clipped}\n"
        f"en: with norm 0.5 < 5 the gradients must stay the same, got {clipped}"
    )


def test_keeps_the_direction_and_the_ratio_between_layers():
    """it: tutti gli strati sono moltiplicati per lo stesso fattore
    en: every layer is multiplied by the same factor"""
    grads = [np.array([1000.0, -2000.0]), np.array([10.0]), np.array([0.5, 0.5, 0.5])]
    clipped, _ = clip_global_norm(grads, 1.0)
    factors = [float(np.linalg.norm(c) / np.linalg.norm(g)) for c, g in zip(clipped, grads)]
    assert np.allclose(factors, factors[0]), (
        f"it: i fattori per strato devono essere uguali, ottenuti {factors}\n"
        f"en: the per-layer factors must be equal, got {factors}"
    )
    assert np.allclose(clipped[0] / np.linalg.norm(clipped[0]), grads[0] / np.linalg.norm(grads[0])), (
        "it: la direzione del gradiente non deve cambiare\n"
        "en: the direction of the gradient must not change"
    )


def test_does_not_modify_the_input_and_handles_zero():
    """it: non modifica grads sul posto; con gradienti nulli non divide per zero
    en: does not modify grads in place; with zero gradients it does not divide by zero"""
    grads = [np.array([300.0, 0.0]), np.array([0.0, 400.0])]
    clip_global_norm(grads, 5.0)
    assert np.allclose(grads[0], [300.0, 0.0]), (
        f"it: grads[0] è stato modificato: {grads[0]}\n"
        f"en: grads[0] was modified: {grads[0]}"
    )
    zeros, total = clip_global_norm([np.zeros(3)], 1.0)
    assert total == 0.0 and np.allclose(zeros[0], 0.0), (
        "it: con gradienti nulli il risultato deve essere nullo (niente NaN)\n"
        "en: with zero gradients the result must be zero (no NaN)"
    )
