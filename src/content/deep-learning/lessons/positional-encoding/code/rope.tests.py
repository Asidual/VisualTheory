import math


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


Q8 = [1.0, 0.5, 1.0, 1.0, 0.5, 1.5, 1.5, 0.5]
K8 = [1.0, 0.0, 1.0, 0.5, 0.5, 1.0, 1.0, 0.5]


def test_position_zero_is_the_identity():
    """it: in posizione 0 non c'è nessuna rotazione: il vettore resta uguale
    en: at position 0 there is no rotation: the vector stays the same"""
    out = rope_rotate(Q8, 0)
    assert len(out) == 8 and all(abs(a - b) < 1e-12 for a, b in zip(out, Q8)), (
        f"it: con m = 0 atteso {Q8}, ottenuto {out}\n"
        f"en: with m = 0 expected {Q8}, got {out}"
    )


def test_single_pair_is_a_counterclockwise_rotation():
    """it: con una coppia (omega = 1) il vettore (1, 0) ruotato di m = 1 diventa (cos 1, sin 1) = (0.5403, 0.8415)
    en: with one pair (omega = 1) the vector (1, 0) rotated with m = 1 becomes (cos 1, sin 1) = (0.5403, 0.8415)"""
    out = rope_rotate([1.0, 0.0], 1)
    assert len(out) == 2 and abs(out[0] - math.cos(1)) < 1e-9 and abs(out[1] - math.sin(1)) < 1e-9, (
        f"it: atteso (0.5403, 0.8415), ottenuto {[round(v, 4) for v in out]} (rotazione antioraria)\n"
        f"en: expected (0.5403, 0.8415), got {[round(v, 4) for v in out]} (counterclockwise rotation)"
    )


def test_second_pair_has_a_lower_frequency():
    """it: con d = 4 la seconda coppia gira con omega = 0.01: (1, 0, 1, 0) in posizione 2 diventa (cos 2, sin 2, cos 0.02, sin 0.02)
    en: with d = 4 the second pair turns with omega = 0.01: (1, 0, 1, 0) at position 2 becomes (cos 2, sin 2, cos 0.02, sin 0.02)"""
    out = rope_rotate([1.0, 0.0, 1.0, 0.0], 2)
    expected = [math.cos(2), math.sin(2), math.cos(0.02), math.sin(0.02)]
    assert len(out) == 4 and all(abs(a - b) < 1e-9 for a, b in zip(out, expected)), (
        f"it: atteso {[round(v, 4) for v in expected]}, ottenuto {[round(v, 4) for v in out]}\n"
        f"en: expected {[round(v, 4) for v in expected]}, got {[round(v, 4) for v in out]}"
    )


def test_base_is_a_parameter():
    """it: la base è un parametro: con base = 100 e d = 4 la seconda coppia gira con omega = 0.1
    en: the base is a parameter: with base = 100 and d = 4 the second pair turns with omega = 0.1"""
    out = rope_rotate([1.0, 0.0, 1.0, 0.0], 2, base=100)
    expected = [math.cos(2), math.sin(2), math.cos(0.2), math.sin(0.2)]
    assert len(out) == 4 and all(abs(a - b) < 1e-9 for a, b in zip(out, expected)), (
        f"it: con base = 100 atteso {[round(v, 4) for v in expected]}, ottenuto {[round(v, 4) for v in out]}\n"
        f"en: with base = 100 expected {[round(v, 4) for v in expected]}, got {[round(v, 4) for v in out]}"
    )


def test_rotation_keeps_the_length():
    """it: la rotazione conserva la lunghezza del vettore
    en: the rotation keeps the length of the vector"""
    out = rope_rotate(Q8, 17)
    assert len(out) == 8 and abs(dot(out, out) - dot(Q8, Q8)) < 1e-9, (
        f"it: |q|^2 prima {dot(Q8, Q8):.6f}, dopo {dot(out, out):.6f}\n"
        f"en: |q|^2 before {dot(Q8, Q8):.6f}, after {dot(out, out):.6f}"
    )


def test_score_depends_only_on_the_offset():
    """it: (m, n) = (5, 2), (25, 22) e (103, 100) hanno la stessa distanza 3 e quindi lo stesso punteggio; (2, 5) ha distanza -3 e un punteggio diverso
    en: (m, n) = (5, 2), (25, 22) and (103, 100) have the same offset 3 and so the same score; (2, 5) has offset -3 and a different score"""
    scores = [dot(rope_rotate(Q8, m), rope_rotate(K8, n)) for m, n in [(5, 2), (25, 22), (103, 100)]]
    assert max(scores) - min(scores) < 1e-9, (
        f"it: stessa distanza ma punteggi diversi: {[round(s, 6) for s in scores]}\n"
        f"en: same offset but different scores: {[round(s, 6) for s in scores]}"
    )
    swapped = dot(rope_rotate(Q8, 2), rope_rotate(K8, 5))
    assert abs(swapped - scores[0]) > 0.1, (
        f"it: scambiando m e n il punteggio deve cambiare ({scores[0]:.4f} contro {swapped:.4f})\n"
        f"en: swapping m and n the score must change ({scores[0]:.4f} versus {swapped:.4f})"
    )


def test_equal_positions_give_the_plain_dot_product():
    """it: con m = n le rotazioni si annullano e il punteggio è q . k
    en: with m = n the rotations cancel and the score is q . k"""
    score = dot(rope_rotate(Q8, 40), rope_rotate(K8, 40))
    assert abs(score - dot(Q8, K8)) < 1e-9, (
        f"it: atteso q . k = {dot(Q8, K8):.4f}, ottenuto {score:.4f}\n"
        f"en: expected q . k = {dot(Q8, K8):.4f}, got {score:.4f}"
    )


def test_input_is_not_modified():
    """it: la funzione restituisce una nuova lista e lascia intatto l'input
    en: the function returns a new list and leaves the input untouched"""
    x = [1.0, 2.0, 3.0, 4.0]
    copy = list(x)
    out = rope_rotate(x, 5)
    assert x == copy, (
        f"it: l'input è stato modificato: {x} invece di {copy}\n"
        f"en: the input was modified: {x} instead of {copy}"
    )
    assert out is not x, (
        "it: devi restituire una nuova lista, non lo stesso oggetto\n"
        "en: you must return a new list, not the same object"
    )
