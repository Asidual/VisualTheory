import math

WORKED = [[0, 1], [1, 0], [3, 4], [4, 3]]  # the worked example: lambda = 4.5 and 0.5, PC1 = (1, 1) / sqrt(2)
DIAGONAL = (1 / math.sqrt(2), 1 / math.sqrt(2))
BOX = [[3, 0, 0], [-3, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 1], [0, 0, -1]]  # variances 3, 4/3, 1/3 along the axes


def _alignment(v, direction):
    """|cosine| between two vectors (the sign of a principal component is arbitrary)."""
    dot = sum(a * b for a, b in zip(v, direction))
    norm = math.sqrt(sum(a * a for a in v)) * math.sqrt(sum(b * b for b in direction))
    return abs(dot) / norm


def test_unit_length():
    """it: il vettore restituito ha lunghezza 1
    en: the returned vector has length 1"""
    v, _ = first_component(WORKED)
    length = math.sqrt(sum(x * x for x in v))
    assert abs(length - 1.0) < 1e-6, (
        f"it: la lunghezza di v e' {length}, deve essere 1: normalizza il vettore a ogni passo\n"
        f"en: the length of v is {length}, it must be 1: normalize the vector at every step"
    )


def test_direction_of_the_worked_example():
    """it: sull'esempio svolto la direzione e' (1, 1) / radice di 2
    en: on the worked example the direction is (1, 1) / sqrt(2)"""
    v, _ = first_component(WORKED)
    cosine = _alignment(v, DIAGONAL)
    assert cosine > 0.999999, (
        f"it: v = {v} non e' parallelo a (1, 1) (|coseno| = {cosine})\n"
        f"en: v = {v} is not parallel to (1, 1) (|cosine| = {cosine})"
    )


def test_ratio_of_the_worked_example():
    """it: la prima componente spiega il 90% della varianza (4.5 su 5)
    en: the first component explains 90% of the variance (4.5 out of 5)"""
    _, ratio = first_component(WORKED)
    assert abs(ratio - 0.9) < 1e-6, (
        f"it: quota di varianza attesa 0.9 (4.5 / 5), ottenuta {ratio}\n"
        f"en: expected explained variance ratio 0.9 (4.5 / 5), got {ratio}"
    )


def test_data_must_be_centred():
    """it: spostare tutti i punti di (30, 0) non cambia ne' la direzione ne' la quota di varianza
    en: moving every point by (30, 0) changes neither the direction nor the ratio"""
    shifted = [[x + 30, y] for x, y in WORKED]
    v, ratio = first_component(shifted)
    assert _alignment(v, DIAGONAL) > 0.999999, (
        f"it: con i punti spostati v = {v}: hai tolto la media dai dati prima di calcolare la covarianza?\n"
        f"en: with the shifted points v = {v}: did you subtract the mean from the data before computing the covariance?"
    )
    assert abs(ratio - 0.9) < 1e-6, (
        f"it: con i punti spostati la quota vale {ratio}, deve restare 0.9\n"
        f"en: with the shifted points the ratio is {ratio}, it must stay 0.9"
    )


def test_three_dimensions():
    """it: in 3 dimensioni la quota e' lambda_1 / (lambda_1 + lambda_2 + lambda_3) = 3 / (14/3) = 9/14
    en: in 3 dimensions the ratio is lambda_1 / (lambda_1 + lambda_2 + lambda_3) = 3 / (14/3) = 9/14"""
    v, ratio = first_component(BOX)
    assert _alignment(v, (1, 0, 0)) > 0.999999, (
        f"it: la direzione attesa e' l'asse x, ottenuta {v}\n"
        f"en: the expected direction is the x axis, got {v}"
    )
    assert abs(ratio - 9 / 14) < 1e-6, (
        f"it: quota attesa 9/14 = {9 / 14:.6f}, ottenuta {ratio}. Dividi per la traccia (la somma delle varianze), non per un altro autovalore\n"
        f"en: expected ratio 9/14 = {9 / 14:.6f}, got {ratio}. Divide by the trace (the sum of the variances), not by another eigenvalue"
    )


def test_input_is_not_modified():
    """it: la funzione non modifica la lista di punti ricevuta
    en: the function does not modify the list of points it receives"""
    points = [[0.0, 1.0], [1.0, 0.0], [3.0, 4.0], [4.0, 3.0]]
    first_component(points)
    assert points == [[0.0, 1.0], [1.0, 0.0], [3.0, 4.0], [4.0, 3.0]], (
        f"it: i punti sono stati modificati: {points}. Crea una nuova lista invece di cambiare quella ricevuta\n"
        f"en: the points were modified: {points}. Build a new list instead of changing the one you received"
    )
