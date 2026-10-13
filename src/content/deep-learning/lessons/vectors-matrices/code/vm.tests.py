import numpy as np


def test_matvec_example():
    """it: M = [[2, -1], [1, 3]] manda (1, 2) in (0, 7)
    en: M = [[2, -1], [1, 3]] sends (1, 2) to (0, 7)"""
    result = matvec([[2, -1], [1, 3]], [1, 2])
    assert np.allclose(result, [0, 7]), (
        f"it: atteso (0, 7) = 1*(2, 1) + 2*(-1, 3), ottenuto {result}\n"
        f"en: expected (0, 7) = 1*(2, 1) + 2*(-1, 3), got {result}"
    )


def test_matvec_columns_are_images_of_the_basis():
    """it: le colonne sono le immagini dei vettori base: M (1, 0) è la prima colonna, M (0, 1) la seconda
    en: the columns are the images of the basis vectors: M (1, 0) is the first column, M (0, 1) the second"""
    M = [[1, 2], [3, 4]]
    first = matvec(M, [1, 0])
    second = matvec(M, [0, 1])
    assert np.allclose(first, [1, 3]), (
        f"it: M (1, 0) deve essere la prima COLONNA (1, 3), non la prima riga; ottenuto {first}\n"
        f"en: M (1, 0) must be the first COLUMN (1, 3), not the first row; got {first}"
    )
    assert np.allclose(second, [2, 4]), (
        f"it: M (0, 1) deve essere la seconda colonna (2, 4); ottenuto {second}\n"
        f"en: M (0, 1) must be the second column (2, 4); got {second}"
    )


def test_matvec_returns_two_numbers():
    """it: il risultato è un array con due componenti
    en: the result is an array with two components"""
    result = np.asarray(matvec([[1, 0], [0, 1]], [3, -4]))
    assert result.shape == (2,), (
        f"it: atteso un vettore con 2 componenti, ottenuta la forma {result.shape}\n"
        f"en: expected a vector with 2 components, got shape {result.shape}"
    )
    assert np.allclose(result, [3, -4]), (
        f"it: l'identità non deve cambiare il vettore, ottenuto {result}\n"
        f"en: the identity must not change the vector, got {result}"
    )


def test_det2():
    """it: det = ad - bc: 7 per [[2, -1], [1, 3]], -1 per lo specchio, 0 per una matrice con colonne parallele
    en: det = ad - bc: 7 for [[2, -1], [1, 3]], -1 for the mirror, 0 for a matrix with parallel columns"""
    assert abs(det2([[2, -1], [1, 3]]) - 7) < 1e-9, (
        "it: det [[2, -1], [1, 3]] = 2*3 - (-1)*1 = 7\n"
        "en: det [[2, -1], [1, 3]] = 2*3 - (-1)*1 = 7"
    )
    assert abs(det2([[1, 0], [0, -1]]) + 1) < 1e-9, (
        "it: lo specchio [[1, 0], [0, -1]] ha determinante -1\n"
        "en: the mirror [[1, 0], [0, -1]] has determinant -1"
    )
    assert abs(det2([[1, 2], [2, 4]])) < 1e-9, (
        "it: le colonne (1, 2) e (2, 4) sono parallele, quindi il determinante è 0\n"
        "en: the columns (1, 2) and (2, 4) are parallel, so the determinant is 0"
    )


def test_compose_order():
    """it: AB applica prima B: taglio dopo rotazione e rotazione dopo taglio sono matrici diverse
    en: AB applies B first: shear after rotation and rotation after shear are different matrices"""
    S = [[1, 1], [0, 1]]
    R = [[0, -1], [1, 0]]
    sr = compose(S, R)
    rs = compose(R, S)
    assert np.allclose(sr, [[1, -1], [1, 0]]), (
        f"it: compose(S, R) (prima R, poi S) deve essere [[1, -1], [1, 0]], ottenuto {sr}\n"
        f"en: compose(S, R) (R first, then S) must be [[1, -1], [1, 0]], got {sr}"
    )
    assert np.allclose(rs, [[0, -1], [1, 1]]), (
        f"it: compose(R, S) (prima S, poi R) deve essere [[0, -1], [1, 1]], ottenuto {rs}\n"
        f"en: compose(R, S) (S first, then R) must be [[0, -1], [1, 1]], got {rs}"
    )


def test_compose_matches_two_steps():
    """it: (AB) v coincide con A (B v)
    en: (AB) v equals A (B v)"""
    A = [[2, 0], [0, 3]]
    B = [[1, 1], [0, 1]]
    v = [1, 2]
    together = matvec(compose(A, B), v)
    one_by_one = matvec(A, matvec(B, v))
    assert np.allclose(together, one_by_one), (
        f"it: (AB) v = {together} ma A (B v) = {one_by_one}\n"
        f"en: (AB) v = {together} but A (B v) = {one_by_one}"
    )
    assert np.allclose(together, [6, 6]), (
        f"it: B (1, 2) = (3, 2), poi A lo manda in (6, 6); ottenuto {together}\n"
        f"en: B (1, 2) = (3, 2), then A sends it to (6, 6); got {together}"
    )
