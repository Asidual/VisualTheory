import numpy as np


def matvec(M, v):
    """it: restituisce M v come combinazione lineare delle colonne di M: v[0] * (prima colonna) + v[1] * (seconda colonna).
    Non usare @ né np.dot.
    en: returns M v as a linear combination of the columns of M: v[0] * (first column) + v[1] * (second column).
    Do not use @ or np.dot.

    M: matrice 2x2 (lista di liste o array) / 2x2 matrix (list of lists or array)
    v: vettore con 2 componenti / vector with 2 components
    """
    M = np.array(M, dtype=float)
    v = np.array(v, dtype=float)
    return v[0] * M[:, 0] + v[1] * M[:, 1]  # x1 * M i-hat + x2 * M j-hat


def det2(M):
    """it: determinante di una matrice 2x2, cioè l'area (con segno) dell'immagine del quadrato unitario.
    en: determinant of a 2x2 matrix, i.e. the signed area of the image of the unit square."""
    M = np.array(M, dtype=float)
    return float(M[0, 0] * M[1, 1] - M[0, 1] * M[1, 0])


def compose(A, B):
    """it: la matrice AB, che applica prima B e poi A. Le colonne di AB sono A applicata alle colonne di B.
    en: the matrix AB, which applies B first and then A. The columns of AB are A applied to the columns of B."""
    A = np.array(A, dtype=float)
    B = np.array(B, dtype=float)
    first = matvec(A, B[:, 0])
    second = matvec(A, B[:, 1])
    return np.column_stack([first, second])


# Prova: il taglio S e la rotazione R di 90 gradi / Try it: the shear S and the 90-degree rotation R
S = [[1, 1], [0, 1]]
R = [[0, -1], [1, 0]]
print(matvec(S, [1, 2]))  # (3, 2)
print(det2([[2, -1], [1, 3]]))  # 7
print(compose(S, R))  # [[1, -1], [1, 0]]
