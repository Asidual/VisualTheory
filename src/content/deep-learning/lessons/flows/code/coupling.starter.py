import math


def affine_coupling_forward(x, s, m):
    """it: strato di accoppiamento affine. x e' una lista di 2d numeri: la prima meta x_a condiziona, la seconda x_b viene trasformata.
    y_a = x_a;  y_b = x_b * exp(s(x_a)) + m(x_a)  (elemento per elemento). Restituisce (y, log_det) con log_det = ln|det J| = somma di s(x_a).
    en: affine coupling layer. x is a list of 2d numbers: the first half x_a conditions, the second x_b is transformed.
    y_a = x_a;  y_b = x_b * exp(s(x_a)) + m(x_a)  (elementwise). Returns (y, log_det) with log_det = ln|det J| = sum of s(x_a).

    s, m: funzioni che prendono una lista di d numeri e ne restituiscono una di d / functions taking a list of d numbers and returning one of d
    """
    d = len(x) // 2
    x_a, x_b = list(x[:d]), list(x[d:])
    # TODO: calcola s(x_a) e m(x_a), poi y_b e il log-determinante / compute s(x_a) and m(x_a), then y_b and the log-determinant
    y = list(x)
    log_det = 0.0
    return y, log_det


def affine_coupling_inverse(y, s, m):
    """it: inversa dello strato. x_a = y_a;  x_b = (y_b - m(y_a)) * exp(-s(y_a)). Restituisce (x, log_det_inv),
    dove log_det_inv e' il log-determinante della mappa inversa (= meno quello della mappa diretta).
    en: inverse of the layer. x_a = y_a;  x_b = (y_b - m(y_a)) * exp(-s(y_a)). Returns (x, log_det_inv),
    where log_det_inv is the log-determinant of the inverse map (= minus that of the forward map).
    """
    d = len(y) // 2
    y_a, y_b = list(y[:d]), list(y[d:])
    # TODO: calcola s(y_a) e m(y_a), poi x_b e il log-determinante dell'inversa / compute s(y_a) and m(y_a), then x_b and the log-determinant of the inverse
    x = list(y)
    log_det_inv = 0.0
    return x, log_det_inv


# Prova / Try it
s = lambda a: [0.2 * a[0], -0.5 * a[1]]
m = lambda a: [a[1], a[0]]
x = [1.0, -2.0, 0.5, 3.0]
y, log_det = affine_coupling_forward(x, s, m)
print(y, log_det)
print(affine_coupling_inverse(y, s, m))
