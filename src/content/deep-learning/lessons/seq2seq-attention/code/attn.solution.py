import math


def dot(s, h):
    """it: prodotto scalare di due liste di numeri (punteggio moltiplicativo).
    en: dot product of two lists of numbers (multiplicative score)."""
    return sum(a * b for a, b in zip(s, h))


def softmax(scores):
    """it: trasforma i punteggi in pesi positivi che sommano a 1, sottraendo il massimo per stabilità.
    en: turns scores into positive weights that sum to 1, subtracting the maximum for stability."""
    m = max(scores)
    exps = [math.exp(e - m) for e in scores]  # exp(e - max) <= 1: niente overflow / no overflow
    total = sum(exps)
    return [x / total for x in exps]


def attention(queries, states, score=None):
    """it: un passo di attenzione per ogni query (stato del decoder).
    Restituisce (weights, contexts): weights[i][j] = alpha_ij (T' righe, T colonne, ogni riga somma a 1) e
    contexts[i] = somma_j alpha_ij * states[j] (lista di numeri come uno stato dell'encoder).
    en: one attention step for every query (decoder state).
    Returns (weights, contexts): weights[i][j] = alpha_ij (T' rows, T columns, every row sums to 1) and
    contexts[i] = sum_j alpha_ij * states[j] (a list of numbers like an encoder state).

    queries: lista di T' stati del decoder / list of T' decoder states
    states:  lista di T stati dell'encoder / list of T encoder states
    score:   funzione score(s, h) -> numero; se None, prodotto scalare / function score(s, h) -> number; dot product if None
    """
    if score is None:
        score = dot
    weights = []
    contexts = []
    for s in queries:
        e = [score(s, h) for h in states]  # un punteggio per ogni parola sorgente / one score per source word
        alpha = softmax(e)  # softmax sulle parole sorgente j, non sulle query / over source words j, not over queries
        c = [sum(a * h[k] for a, h in zip(alpha, states)) for k in range(len(states[0]))]  # media degli stati dell'ENCODER
        weights.append(alpha)
        contexts.append(c)
    return weights, contexts


# Prova / Example (stessi numeri dell'esercizio a carta e penna / same numbers as the pen-and-paper exercise)
states = [[1, 0], [0, 2], [-1, 1]]
w, c = attention([[1, 1]], states)
print([round(x, 4) for x in w[0]], [round(x, 4) for x in c[0]])
