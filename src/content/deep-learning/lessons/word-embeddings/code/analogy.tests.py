import numpy as np


def test_king_queen():
    """it: re - uomo + donna è più vicino a regina
    en: king - man + woman is closest to queen"""
    result = analogy("king", "man", "woman", words, vectors)
    assert result == "queen", (
        f"it: atteso 'queen', ottenuto {result!r}. Controlla q = a - b + c e il confronto con il coseno\n"
        f"en: expected 'queen', got {result!r}. Check q = a - b + c and the cosine comparison"
    )


def test_inputs_are_left_out():
    """it: con lam = 0 il vettore cercato coincide con a, ma a, b e c non sono candidati
    en: with lam = 0 the query equals a, but a, b and c are not candidates"""
    result = analogy("king", "man", "woman", words, vectors, lam=0.0)
    assert result == "prince", (
        f"it: con lam = 0 e le parole di partenza escluse atteso 'prince', ottenuto {result!r}\n"
        f"en: with lam = 0 and the input words left out expected 'prince', got {result!r}"
    )


def test_works_on_other_vocabularies():
    """it: la funzione usa i parametri words e vectors, non le variabili globali
    en: the function uses the words and vectors parameters, not the global variables"""
    other_words = ["France", "Paris", "Italy", "Rome", "Japan", "Tokyo", "cat"]
    other_vectors = np.array([
        [1.0, 0.0], [1.0, 2.0],      # France, Paris
        [2.0, -1.0], [2.0, 1.0],     # Italy, Rome
        [-2.0, 0.0], [-2.0, 2.0],    # Japan, Tokyo
        [0.0, -3.0],                 # cat
    ])
    result = analogy("Paris", "France", "Italy", other_words, other_vectors)
    assert result == "Rome", (
        f"it: atteso 'Rome' (Paris - France + Italy), ottenuto {result!r}\n"
        f"en: expected 'Rome' (Paris - France + Italy), got {result!r}"
    )
    result = analogy("Tokyo", "Japan", "France", other_words, other_vectors)
    assert result == "Paris", (
        f"it: atteso 'Paris' (Tokyo - Japan + France), ottenuto {result!r}\n"
        f"en: expected 'Paris' (Tokyo - Japan + France), got {result!r}"
    )


def test_returns_a_word():
    """it: restituisce una parola (stringa), non un indice
    en: returns a word (a string), not an index"""
    result = analogy("prince", "king", "queen", words, vectors)
    assert isinstance(result, str), (
        f"it: serve una stringa, ottenuto {type(result).__name__}\n"
        f"en: a string is expected, got {type(result).__name__}"
    )
