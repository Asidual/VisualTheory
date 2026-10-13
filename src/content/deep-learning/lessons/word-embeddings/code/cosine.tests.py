import numpy as np


def test_known_value():
    """it: (3, 4) e (4, 3) hanno coseno 24/25 = 0.96
    en: (3, 4) and (4, 3) have cosine 24/25 = 0.96"""
    result = cosine_similarity([3, 4], [4, 3])
    assert np.isclose(result, 0.96), (
        f"it: atteso 0.96 (= 24 / (5 * 5)), ottenuto {result}\n"
        f"en: expected 0.96 (= 24 / (5 * 5)), got {result}"
    )


def test_parallel_orthogonal_opposite():
    """it: vettori paralleli danno 1, ortogonali 0, opposti -1
    en: parallel vectors give 1, orthogonal ones 0, opposite ones -1"""
    parallel = cosine_similarity([1, 2, 3], [2, 4, 6])
    orthogonal = cosine_similarity([1, 0, 0], [0, 5, 0])
    opposite = cosine_similarity([1, 2, 3], [-1, -2, -3])
    assert np.isclose(parallel, 1.0), (
        f"it: due vettori paralleli devono dare 1, ottenuto {parallel}\n"
        f"en: two parallel vectors must give 1, got {parallel}"
    )
    assert np.isclose(orthogonal, 0.0), (
        f"it: due vettori ortogonali devono dare 0, ottenuto {orthogonal}\n"
        f"en: two orthogonal vectors must give 0, got {orthogonal}"
    )
    assert np.isclose(opposite, -1.0), (
        f"it: due vettori opposti devono dare -1, ottenuto {opposite}\n"
        f"en: two opposite vectors must give -1, got {opposite}"
    )


def test_ignores_length():
    """it: moltiplicare un vettore per una costante positiva non cambia il coseno
    en: multiplying a vector by a positive constant does not change the cosine"""
    base = cosine_similarity([1.0, -2.0, 0.5], [0.3, 0.4, 2.0])
    scaled = cosine_similarity([7.0, -14.0, 3.5], [0.03, 0.04, 0.2])
    assert np.isclose(base, scaled), (
        f"it: il coseno dipende solo dalla direzione: {base} contro {scaled}\n"
        f"en: the cosine depends only on direction: {base} versus {scaled}"
    )


def test_accepts_lists_and_returns_a_number():
    """it: accetta liste Python e restituisce un numero (non un array)
    en: accepts Python lists and returns a number (not an array)"""
    result = cosine_similarity([1, 1], [1, 0])
    assert np.ndim(result) == 0, (
        f"it: il risultato deve essere un numero singolo, non un array di forma {np.shape(result)}\n"
        f"en: the result must be a single number, not an array of shape {np.shape(result)}"
    )
    assert np.isclose(result, np.sqrt(0.5)), (
        f"it: atteso cos(45 gradi) = 0.7071, ottenuto {result}\n"
        f"en: expected cos(45 degrees) = 0.7071, got {result}"
    )


def test_zero_vector():
    """it: con il vettore nullo restituisce 0.0 invece di NaN
    en: with the zero vector it returns 0.0 instead of NaN"""
    result = cosine_similarity([0, 0], [1, 2])
    assert result == 0.0, (
        f"it: l'angolo con il vettore nullo non è definito: restituisci 0.0, non {result}\n"
        f"en: the angle with the zero vector is undefined: return 0.0, not {result}"
    )
