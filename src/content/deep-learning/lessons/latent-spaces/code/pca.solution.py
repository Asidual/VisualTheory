import math


def first_component(points, iterations=200):
    """it: prima componente principale di `points` (lista di punti, ciascuno una lista di d numeri) con la
    power iteration. Restituisce (v, ratio): v e' il vettore di lunghezza 1 e ratio la quota di varianza spiegata.
    en: first principal component of `points` (a list of points, each a list of d numbers) by power iteration.
    Returns (v, ratio): v is the unit vector and ratio the explained variance ratio.
    """
    n = len(points)
    d = len(points[0])

    # 1. centre the data: subtract the mean of every coordinate
    mean = [sum(p[k] for p in points) / n for k in range(d)]
    centred = [[p[k] - mean[k] for k in range(d)] for p in points]

    # 2. covariance matrix, 1/n convention: C[a][b] = (1/n) * sum_i x~_ia * x~_ib
    cov = [[sum(c[a] * c[b] for c in centred) / n for b in range(d)] for a in range(d)]

    # 3. power iteration: v <- C v / |C v|  (start from a vector that is not special)
    v = [1.0 + 0.1 * k for k in range(d)]
    for _ in range(iterations):
        w = [sum(cov[a][b] * v[b] for b in range(d)) for a in range(d)]
        norm = math.sqrt(sum(x * x for x in w))
        v = [x / norm for x in w]

    # 4. eigenvalue = v^T C v, explained variance ratio = lambda_1 / trace(C)
    eigenvalue = sum(v[a] * cov[a][b] * v[b] for a in range(d) for b in range(d))
    ratio = eigenvalue / sum(cov[a][a] for a in range(d))
    return v, ratio


# Prova: i quattro punti dell'esempio svolto / Try it: the four points of the worked example
v, ratio = first_component([[0, 1], [1, 0], [3, 4], [4, 3]])
print("v =", [round(x, 4) for x in v], " ratio =", round(ratio, 4))
