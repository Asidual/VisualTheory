END = "</w>"


def encode(word, merges):
    """it: tokenizza una parola applicando le fusioni nell'ordine del rango.
    en: tokenizes a word by applying the merges in rank order.

    word:   stringa, es. "lowest" / string, e.g. "lowest"
    merges: lista di coppie (a, b), la prima ha rango 1 / list of pairs (a, b), the first has rank 1
    ritorna / returns: lista di token (stringhe). Il marcatore END chiude la parola.
    Applica ogni fusione, a turno, da sinistra a destra e senza sovrapposizioni.
    Apply each merge in turn, from left to right and without overlaps.
    Non modificare merges / do not modify merges.
    """
    symbols = list(word) + [END]
    for first, second in merges:
        out = []
        i = 0
        while i < len(symbols):
            if i + 1 < len(symbols) and symbols[i] == first and symbols[i + 1] == second:
                out.append(first + second)
                i += 2
            else:
                out.append(symbols[i])
                i += 1
        symbols = out
    return symbols


# Prova: le prime 5 fusioni del corpus classico / Try it: the first 5 merges of the classic corpus
MERGES = [("e", "s"), ("es", "t"), ("est", END), ("l", "o"), ("lo", "w")]
print(encode("lowest", MERGES))
print(encode("newer", MERGES))
