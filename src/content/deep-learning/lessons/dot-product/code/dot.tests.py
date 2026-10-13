import numpy as np


def test_cosine_example():
    """it: per u = (2, 1) e v = (1, 3) il coseno vale 5 / sqrt(50), circa 0.7071 (45 gradi)
    en: for u = (2, 1) and v = (1, 3) the cosine is 5 / sqrt(50), about 0.7071 (45 degrees)"""
    c = cosine_similarity(np.array([2.0, 1.0]), np.array([1.0, 3.0]))
    assert np.isclose(c, 0.7071067811865476), (
        f"it: atteso circa 0.7071, ottenuto {c}\n"
        f"en: expected about 0.7071, got {c}"
    )


def test_cosine_special_angles():
    """it: coseno 1 per vettori paralleli, 0 per perpendicolari, -1 per opposti
    en: cosine 1 for parallel vectors, 0 for perpendicular ones, -1 for opposite ones"""
    u = np.array([3.0, 0.0])
    assert np.isclose(cosine_similarity(u, np.array([2.0, 0.0])), 1.0), (
        "it: due vettori paralleli e concordi devono avere coseno 1\n"
        "en: two parallel vectors pointing the same way must have cosine 1"
    )
    assert np.isclose(cosine_similarity(u, np.array([0.0, 5.0])), 0.0), (
        "it: due vettori perpendicolari devono avere coseno 0\n"
        "en: two perpendicular vectors must have cosine 0"
    )
    assert np.isclose(cosine_similarity(u, np.array([-4.0, 0.0])), -1.0), (
        "it: due vettori opposti devono avere coseno -1\n"
        "en: two opposite vectors must have cosine -1"
    )


def test_cosine_ignores_length():
    """it: moltiplicare un vettore per un numero positivo non cambia il coseno
    en: multiplying a vector by a positive number does not change the cosine"""
    u = np.array([2.0, 1.0])
    v = np.array([1.0, 3.0])
    base = cosine_similarity(u, v)
    scaled = cosine_similarity(u, 10.0 * v)
    assert np.isclose(base, scaled), (
        f"it: il coseno con 10*v vale {scaled} invece di {base}: hai diviso per le norme?\n"
        f"en: the cosine with 10*v is {scaled} instead of {base}: did you divide by the norms?"
    )
    assert not np.isclose(dot(u, 10.0 * v), dot(u, v)), (
        "it: il prodotto scalare invece deve cambiare con 10*v\n"
        "en: the dot product, instead, must change with 10*v"
    )


def test_cosine_zero_vector():
    """it: con un vettore nullo restituisce 0.0, non NaN
    en: with a zero vector it returns 0.0, not NaN"""
    c = cosine_similarity(np.array([0.0, 0.0]), np.array([1.0, 2.0]))
    assert c == 0.0, (
        f"it: con un vettore nullo atteso 0.0, ottenuto {c}\n"
        f"en: with a zero vector expected 0.0, got {c}"
    )


def test_project_example():
    """it: la proiezione di (1, 3) su (2, 1) è (2, 1); quella di (2, -1) su (3, 4) è (0.24, 0.32)
    en: the projection of (1, 3) onto (2, 1) is (2, 1); that of (2, -1) onto (3, 4) is (0.24, 0.32)"""
    p = project(np.array([1.0, 3.0]), np.array([2.0, 1.0]))
    assert np.allclose(p, [2.0, 1.0]), (
        f"it: atteso (2, 1), ottenuto {p}\n"
        f"en: expected (2, 1), got {p}"
    )
    q = project(np.array([2.0, -1.0]), np.array([3.0, 4.0]))
    assert np.allclose(q, [0.24, 0.32]), (
        f"it: atteso (0.24, 0.32), ottenuto {q}\n"
        f"en: expected (0.24, 0.32), got {q}"
    )


def test_project_remainder_is_perpendicular():
    """it: b meno la sua proiezione su a è perpendicolare ad a
    en: b minus its projection onto a is perpendicular to a"""
    a = np.array([3.0, 4.0])
    b = np.array([2.0, -1.0])
    remainder = b - project(b, a)
    assert np.isclose(dot(a, remainder), 0.0), (
        f"it: a . (b - p) deve essere 0, invece è {dot(a, remainder)}\n"
        f"en: a . (b - p) must be 0, but it is {dot(a, remainder)}"
    )


def test_project_depends_only_on_direction_of_a():
    """it: sostituire a con 5*a non cambia la proiezione; con a nullo si ottengono zeri
    en: replacing a with 5*a does not change the projection; with a = 0 you get zeros"""
    b = np.array([1.0, 3.0])
    p1 = project(b, np.array([2.0, 1.0]))
    p2 = project(b, np.array([10.0, 5.0]))
    assert np.allclose(p1, p2), (
        f"it: con 5*a atteso {p1}, ottenuto {p2}\n"
        f"en: with 5*a expected {p1}, got {p2}"
    )
    z = project(b, np.array([0.0, 0.0]))
    assert np.allclose(z, [0.0, 0.0]), (
        f"it: con a nullo atteso (0, 0), ottenuto {z}\n"
        f"en: with a = 0 expected (0, 0), got {z}"
    )
