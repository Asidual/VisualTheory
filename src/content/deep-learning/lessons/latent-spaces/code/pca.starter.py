import math


def first_component(points, iterations=200):
    """it: prima componente principale di `points` (lista di punti, ciascuno una lista di d numeri) con la
    power iteration. Restituisce (v, ratio): v e' il vettore di lunghezza 1 e ratio la quota di varianza spiegata.
    en: first principal component of `points` (a list of points, each a list of d numbers) by power iteration.
    Returns (v, ratio): v is the unit vector and ratio the explained variance ratio.
    """
    n = len(points)
    d = len(points[0])

    # TODO 1: centre the data (subtract the mean of every coordinate) / centra i dati (togli la media di ogni coordinata)
    centred = [list(p) for p in points]

    # covariance matrix, 1/n convention (already written) / matrice di covarianza, convenzione 1/n (gia' scritta)
    cov = [[sum(c[a] * c[b] for c in centred) / n for b in range(d)] for a in range(d)]

    # power iteration (start from a vector that is not special) / power iteration (parti da un vettore qualunque)
    v = [1.0 + 0.1 * k for k in range(d)]
    for _ in range(iterations):
        w = [sum(cov[a][b] * v[b] for b in range(d)) for a in range(d)]
        # TODO 2: make w a vector of length 1 and keep it as the new v / dai a w lunghezza 1 e tienilo come nuovo v
        v = w

    # TODO 3: eigenvalue = v^T C v, then ratio = eigenvalue / trace(C) / autovalore e poi quota di varianza spiegata
    ratio = 1.0
    return v, ratio


# Prova: i quattro punti dell'esempio svolto / Try it: the four points of the worked example
v, ratio = first_component([[0, 1], [1, 0], [3, 4], [4, 3]])
print("v =", [round(x, 4) for x in v], " ratio =", round(ratio, 4))
