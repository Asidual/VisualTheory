END = "</w>"


def get_pair_counts(words):
    """it: conta le coppie di simboli adiacenti, pesate con la frequenza della parola.
    en: counts adjacent symbol pairs, weighted by the frequency of the word.

    words: dict {tupla di simboli: frequenza} / dict {tuple of symbols: frequency},
           es. {("l", "o", "w", "</w>"): 5}
    ritorna / returns: dict {(a, b): conteggio}, nell'ordine di prima comparsa
                       (parole nell'ordine del dict, coppie da sinistra a destra)
    """
    counts = {}
    for symbols, freq in words.items():
        for pair in zip(symbols, symbols[1:]):
            counts[pair] = counts.get(pair, 0) + freq
    return counts


def merge(words, pair):
    """it: sostituisce ogni occorrenza di pair = (a, b) con il simbolo nuovo a + b.
    en: replaces every occurrence of pair = (a, b) with the new symbol a + b.

    Scorri ogni parola da sinistra a destra, senza sovrapposizioni.
    Scan each word from left to right, without overlaps.
    Ritorna un NUOVO dict {tupla: frequenza} / returns a NEW dict {tuple: frequency};
    non modificare words / do not modify words.
    """
    first, second = pair
    new_words = {}
    for symbols, freq in words.items():
        out = []
        i = 0
        while i < len(symbols):
            if i + 1 < len(symbols) and symbols[i] == first and symbols[i + 1] == second:
                out.append(first + second)
                i += 2
            else:
                out.append(symbols[i])
                i += 1
        key = tuple(out)
        new_words[key] = new_words.get(key, 0) + freq
    return new_words


def best_pair(counts):
    """La coppia piu' frequente; a pari merito la prima per ordine di comparsa nel dict."""
    return max(counts, key=counts.get)


def train(words, num_merges):
    """Ripete: conta le coppie, fondi la piu' frequente. Si ferma se nessuna coppia compare almeno 2 volte.
    Repeats: count the pairs, merge the most frequent one. Stops if no pair occurs at least twice.
    Ritorna l'elenco delle fusioni (coppie) in ordine di rango / returns the list of merges in rank order."""
    merges = []
    for _ in range(num_merges):
        counts = get_pair_counts(words)
        if not counts or max(counts.values()) < 2:
            break
        pair = best_pair(counts)
        words = merge(words, pair)
        merges.append(pair)
    return merges


# Prova: il corpus classico di Sennrich et al. (2016) / Try it: the classic corpus of Sennrich et al. (2016)
corpus = {
    ("l", "o", "w", END): 5,
    ("l", "o", "w", "e", "r", END): 2,
    ("n", "e", "w", "e", "s", "t", END): 6,
    ("w", "i", "d", "e", "s", "t", END): 3,
}
print(get_pair_counts(corpus))
print(train(corpus, 3))
