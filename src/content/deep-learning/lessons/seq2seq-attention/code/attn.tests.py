import math

_STATES = [[1, 0], [0, 2], [-1, 1]]
_ALPHA = [0.2447, 0.6652, 0.0900]
_CONTEXT = [0.1547, 1.4205]


def _close(a, b, tol=1e-3):
    return len(a) == len(b) and all(abs(x - y) <= tol for x, y in zip(a, b))


def test_softmax_sums_to_one():
    """it: i pesi sono positivi e sommano a 1 (normalizzazione)
    en: the weights are positive and sum to 1 (normalization)"""
    alpha = softmax([1.0, 2.0, 0.0])
    assert abs(sum(alpha) - 1.0) < 1e-9, (
        f"it: la somma dei pesi deve essere 1, invece è {sum(alpha)}: dividi ogni esponenziale per la somma\n"
        f"en: the weights must sum to 1, got {sum(alpha)}: divide every exponential by their sum"
    )
    assert all(a > 0 for a in alpha), (
        f"it: i pesi devono essere positivi, ho trovato {alpha}\n"
        f"en: the weights must be positive, got {alpha}"
    )


def test_pen_and_paper_example():
    """it: l'esempio a carta e penna: query (1, 1) e tre stati danno pesi (0.2447, 0.6652, 0.0900) e contesto (0.1547, 1.4205)
    en: the pen-and-paper example: query (1, 1) and three states give weights (0.2447, 0.6652, 0.0900) and context (0.1547, 1.4205)"""
    weights, contexts = attention([[1, 1]], _STATES)
    assert _close(weights[0], _ALPHA), (
        f"it: pesi attesi {_ALPHA}, ottenuti {weights[0]}\n"
        f"en: expected weights {_ALPHA}, got {weights[0]}"
    )
    assert _close(contexts[0], _CONTEXT), (
        f"it: contesto atteso {_CONTEXT}, ottenuto {contexts[0]}\n"
        f"en: expected context {_CONTEXT}, got {contexts[0]}"
    )


def test_rows_sum_to_one_not_columns():
    """it: con 2 query e 3 stati la matrice è 2 x 3 e a sommare a 1 sono le righe (softmax sulle parole sorgente), non le colonne
    en: with 2 queries and 3 states the matrix is 2 x 3 and it is the rows that sum to 1 (softmax over source words), not the columns"""
    weights, contexts = attention([[1, 1], [0, 0]], _STATES)
    assert len(weights) == 2 and all(len(row) == 3 for row in weights), (
        f"it: la matrice dei pesi deve avere 2 righe (query) e 3 colonne (stati), invece ha forma {len(weights)} x {len(weights[0]) if weights else 0}\n"
        f"en: the weight matrix must have 2 rows (queries) and 3 columns (states), got shape {len(weights)} x {len(weights[0]) if weights else 0}"
    )
    for i, row in enumerate(weights):
        assert abs(sum(row) - 1.0) < 1e-9, (
            f"it: la riga {i} somma a {sum(row)}, deve sommare a 1: normalizza sulle parole sorgente j, per ogni query i\n"
            f"en: row {i} sums to {sum(row)}, it must sum to 1: normalize over the source words j, for every query i"
        )
    assert _close(weights[1], [1 / 3, 1 / 3, 1 / 3]), (
        f"it: la query nulla ha tutti i punteggi uguali a 0, quindi pesi uniformi 1/3; ottenuti {weights[1]}\n"
        f"en: the zero query gives all scores equal to 0, so uniform weights 1/3; got {weights[1]}"
    )
    column_sums = [sum(weights[i][j] for i in range(2)) for j in range(3)]
    assert not all(abs(s - 1.0) < 1e-6 for s in column_sums), (
        "it: le colonne non devono sommare a 1: hai normalizzato sull'asse sbagliato (sulle query invece che sugli stati)\n"
        "en: the columns must not sum to 1: you normalized over the wrong axis (over the queries instead of the states)"
    )


def test_stable_with_large_scores():
    """it: con punteggi 1000, 999, 998 non c'è overflow e i pesi sono (0.6652, 0.2447, 0.0900); con punteggi molto distanti (1000, 0, -1000) i pesi sono (1, 0, 0)
    en: with scores 1000, 999, 998 there is no overflow and the weights are (0.6652, 0.2447, 0.0900); with widely spread scores (1000, 0, -1000) the weights are (1, 0, 0)"""
    states = [[1000, 0], [999, 0], [998, 0]]
    try:
        weights, _ = attention([[1, 0]], states)
    except OverflowError:
        raise AssertionError(
            "it: math.exp è andato in overflow: sottrai il massimo dei punteggi prima di esponenziare\n"
            "en: math.exp overflowed: subtract the maximum score before exponentiating"
        )
    assert _close(weights[0], [0.6652, 0.2447, 0.0900]), (
        f"it: pesi attesi (0.6652, 0.2447, 0.0900), ottenuti {weights[0]}\n"
        f"en: expected weights (0.6652, 0.2447, 0.0900), got {weights[0]}"
    )
    spread = [[1000, 0], [0, 0], [-1000, 0]]  # punteggi 1000, 0, -1000 / scores 1000, 0, -1000
    try:
        weights, _ = attention([[1, 0]], spread)
    except OverflowError:
        raise AssertionError(
            "it: con punteggi 1000, 0, -1000 math.exp è andato in overflow: devi sottrarre il MASSIMO (non il minimo) dei punteggi, così tutti gli esponenti sono <= 0\n"
            "en: with scores 1000, 0, -1000 math.exp overflowed: subtract the MAXIMUM (not the minimum) score, so that every exponent is <= 0"
        )
    assert _close(weights[0], [1.0, 0.0, 0.0]), (
        f"it: con punteggi 1000, 0, -1000 i pesi attesi sono (1, 0, 0), ottenuti {weights[0]}\n"
        f"en: with scores 1000, 0, -1000 the expected weights are (1, 0, 0), got {weights[0]}"
    )


def test_context_is_built_from_encoder_states():
    """it: il contesto media gli stati dell'encoder, non le query (stati e query hanno dimensioni diverse)
    en: the context averages the encoder states, not the queries (states and queries have different sizes)"""
    states = [[1.0, 0.0], [0.0, 1.0]]

    def score(s, h):  # usa solo le prime due componenti della query / uses only the first two components of the query
        return s[0] * h[0] + s[1] * h[1]

    weights, contexts = attention([[0.0, 0.0, 5.0]], states, score=score)
    assert len(contexts[0]) == 2, (
        f"it: il contesto deve avere la dimensione degli stati dell'encoder (2), non quella della query: ha {len(contexts[0])} componenti\n"
        f"en: the context must have the size of the encoder states (2), not that of the query: it has {len(contexts[0])} components"
    )
    assert _close(contexts[0], [0.5, 0.5]), (
        f"it: con pesi uniformi il contesto è (0.5, 0.5), ottenuto {contexts[0]}\n"
        f"en: with uniform weights the context is (0.5, 0.5), got {contexts[0]}"
    )


def test_custom_score_function():
    """it: la funzione di punteggio passata viene usata al posto del prodotto scalare (qui: meno la distanza al quadrato)
    en: the score function passed in is used instead of the dot product (here: minus the squared distance)"""
    states = [[0.0, 0.0], [1.0, 0.0], [3.0, 0.0]]

    def score(s, h):
        return -sum((a - b) ** 2 for a, b in zip(s, h))

    weights, contexts = attention([[1.0, 0.0]], states, score=score)
    exps = [math.exp(-1.0), 1.0, math.exp(-4.0)]
    expected = [x / sum(exps) for x in exps]
    assert _close(weights[0], expected), (
        f"it: con punteggi (-1, 0, -4) i pesi attesi sono {expected}, ottenuti {weights[0]}\n"
        f"en: with scores (-1, 0, -4) the expected weights are {expected}, got {weights[0]}"
    )
    c0 = sum(a * h[0] for a, h in zip(expected, states))
    assert abs(contexts[0][0] - c0) < 1e-3 and abs(contexts[0][1]) < 1e-9, (
        f"it: contesto atteso ({c0:.4f}, 0), ottenuto {contexts[0]}\n"
        f"en: expected context ({c0:.4f}, 0), got {contexts[0]}"
    )


def test_inputs_are_not_modified():
    """it: la funzione non modifica query e stati
    en: the function does not modify queries and states"""
    queries = [[1.0, 1.0], [0.5, -0.5]]
    states = [[1.0, 0.0], [0.0, 2.0], [-1.0, 1.0]]
    q_before = [list(q) for q in queries]
    s_before = [list(h) for h in states]
    attention(queries, states)
    assert queries == q_before and states == s_before, (
        "it: queries o states sono stati modificati: lavora su copie o su nuove liste\n"
        "en: queries or states were modified: work on copies or on new lists"
    )
