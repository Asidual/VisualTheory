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
    # TODO: combine the columns of M with the components of v / combina le colonne di M con le componenti di v
    return np.zeros(2)


def det2(M):
    """it: determinante di una matrice 2x2, cioè l'area (con segno) dell'immagine del quadrato unitario.
    en: determinant of a 2x2 matrix, i.e. the signed area of the image of the unit square."""
    M = np.array(M, dtype=float)
    # TODO: a*d - b*c
    return 0.0


def compose(A, B):
    """it: la matrice AB, che applica prima B e poi A. Le colonne di AB sono A applicata alle colonne di B.
    en: the matrix AB, which applies B first and then A. The columns of AB are A applied to the columns of B."""
    A = np.array(A, dtype=float)
    B = np.array(B, dtype=float)
    # TODO: build the matrix whose columns are matvec(A, column of B) / costruisci la matrice con colonne matvec(A, colonna di B)
    return np.zeros((2, 2))


# Prova: il taglio S e la rotazione R di 90 gradi / Try it: the shear S and the 90-degree rotation R
S = [[1, 1], [0, 1]]
R = [[0, -1], [1, 0]]
print(matvec(S, [1, 2]))  # (3, 2)
print(det2([[2, -1], [1, 3]]))  # 7
print(compose(S, R))  # [[1, -1], [1, 0]]
