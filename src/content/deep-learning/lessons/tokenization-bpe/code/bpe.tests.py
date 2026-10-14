CLASSIC = {
    ("l", "o", "w", "</w>"): 5,
    ("l", "o", "w", "e", "r", "</w>"): 2,
    ("n", "e", "w", "e", "s", "t", "</w>"): 6,
    ("w", "i", "d", "e", "s", "t", "</w>"): 3,
}


def test_pair_counts_use_frequencies():
    """it: i conteggi sono pesati con la frequenza delle parole (e 9 = 6 + 3 per la coppia e s)
    en: counts are weighted by word frequency (and 9 = 6 + 3 for the pair e s)"""
    counts = get_pair_counts(CLASSIC)
    assert counts.get(("e", "s")) == 9, (
        f"it: la coppia (e, s) deve valere 6 + 3 = 9, ottenuto {counts.get(('e', 's'))}: hai sommato la frequenza della parola?\n"
        f"en: the pair (e, s) must be 6 + 3 = 9, got {counts.get(('e', 's'))}: did you add the word frequency?"
    )
    assert counts.get(("w", "e")) == 8, (
        f"it: la coppia (w, e) deve valere 2 + 6 = 8, ottenuto {counts.get(('w', 'e'))}\n"
        f"en: the pair (w, e) must be 2 + 6 = 8, got {counts.get(('w', 'e'))}"
    )
    assert counts.get(("t", "</w>")) == 9, (
        f"it: la coppia (t, </w>) deve valere 9, ottenuto {counts.get(('t', '</w>'))}\n"
        f"en: the pair (t, </w>) must be 9, got {counts.get(('t', '</w>'))}"
    )
    assert len(counts) == 14, (
        f"it: nel corpus classico ci sono 14 coppie diverse, ne ho trovate {len(counts)}\n"
        f"en: the classic corpus has 14 different pairs, found {len(counts)}"
    )


def test_pair_counts_order_of_first_appearance():
    """it: le coppie compaiono nell'ordine di prima comparsa (serve alla regola di spareggio)
    en: pairs come in order of first appearance (the tie rule relies on it)"""
    counts = get_pair_counts(CLASSIC)
    first = list(counts)[:3]
    assert first == [("l", "o"), ("o", "w"), ("w", "</w>")], (
        f"it: le prime tre coppie devono essere (l, o), (o, w), (w, </w>), ottenuto {first}\n"
        f"en: the first three pairs must be (l, o), (o, w), (w, </w>), got {first}"
    )


def test_pair_counts_overlapping_occurrences():
    """it: in a a a la coppia (a, a) ha conteggio 2, perché le occorrenze si sovrappongono
    en: in a a a the pair (a, a) has count 2, because occurrences overlap"""
    counts = get_pair_counts({("a", "a", "a"): 1})
    assert counts == {("a", "a"): 2}, (
        f"it: atteso {{('a', 'a'): 2}}, ottenuto {counts}\n"
        f"en: expected {{('a', 'a'): 2}}, got {counts}"
    )
    counts = get_pair_counts({("a", "a", "a"): 3})
    assert counts == {("a", "a"): 6}, (
        f"it: con frequenza 3 il conteggio deve essere 6, ottenuto {counts}\n"
        f"en: with frequency 3 the count must be 6, got {counts}"
    )


def test_pair_counts_single_symbol():
    """it: una parola di un solo simbolo non ha coppie
    en: a one-symbol word has no pairs"""
    assert get_pair_counts({("a",): 7}) == {}, (
        "it: una parola di un solo simbolo non contribuisce a nessuna coppia\n"
        "en: a one-symbol word contributes to no pair"
    )


def test_merge_classic():
    """it: fondere (e, s) nel corpus classico dà es in newest e widest e lascia le altre parole
    en: merging (e, s) in the classic corpus gives es in newest and widest and leaves the other words"""
    merged = merge(CLASSIC, ("e", "s"))
    expected = {
        ("l", "o", "w", "</w>"): 5,
        ("l", "o", "w", "e", "r", "</w>"): 2,
        ("n", "e", "w", "es", "t", "</w>"): 6,
        ("w", "i", "d", "es", "t", "</w>"): 3,
    }
    assert merged == expected, (
        f"it: risultato atteso {expected}, ottenuto {merged}\n"
        f"en: expected {expected}, got {merged}"
    )


def test_merge_does_not_overlap():
    """it: le fusioni vanno da sinistra a destra senza sovrapposizioni (a a a -> aa a; a a a a -> aa aa)
    en: merges go left to right without overlaps (a a a -> aa a; a a a a -> aa aa)"""
    merged = merge({("a", "a", "a", "</w>"): 1}, ("a", "a"))
    assert merged == {("aa", "a", "</w>"): 1}, (
        f"it: a a a con la coppia (a, a) deve diventare aa a, ottenuto {merged}\n"
        f"en: a a a with the pair (a, a) must become aa a, got {merged}"
    )
    merged = merge({("a", "a", "a", "a", "</w>"): 2}, ("a", "a"))
    assert merged == {("aa", "aa", "</w>"): 2}, (
        f"it: a a a a deve diventare aa aa, ottenuto {merged}\n"
        f"en: a a a a must become aa aa, got {merged}"
    )


def test_merge_keeps_frequencies():
    """it: la frequenza di ogni parola resta quella di prima
    en: the frequency of each word stays the same"""
    merged = merge(CLASSIC, ("l", "o"))
    assert merged[("lo", "w", "</w>")] == 5 and merged[("lo", "w", "e", "r", "</w>")] == 2, (
        f"it: le frequenze devono restare 5 e 2, ottenuto {merged}\n"
        f"en: the frequencies must stay 5 and 2, got {merged}"
    )
    assert sum(merged.values()) == 16, (
        f"it: il totale delle parole deve restare 16, ottenuto {sum(merged.values())}\n"
        f"en: the total number of words must stay 16, got {sum(merged.values())}"
    )


def test_merge_matches_whole_symbols():
    """it: la coppia (a, b) non va cercata dentro un simbolo lungo come ca
    en: the pair (a, b) must not be looked for inside a long symbol such as ca"""
    words = {("ca", "b", "</w>"): 4, ("a", "b", "</w>"): 1}
    merged = merge(words, ("a", "b"))
    assert merged == {("ca", "b", "</w>"): 4, ("ab", "</w>"): 1}, (
        f"it: solo il simbolo a seguito da b va fuso; ca e b restano separati. Ottenuto {merged}\n"
        f"en: only the symbol a followed by b is merged; ca and b stay apart. Got {merged}"
    )


def test_merge_does_not_modify_input():
    """it: merge restituisce un nuovo dict e non modifica quello ricevuto
    en: merge returns a new dict and does not modify the one it receives"""
    original = {("a", "a", "a", "</w>"): 1, ("a", "b", "</w>"): 2}
    snapshot = dict(original)
    merged = merge(original, ("a", "a"))
    assert original == snapshot, (
        f"it: l'argomento words e' stato modificato: ora vale {original}\n"
        f"en: the words argument was modified: it is now {original}"
    )
    assert merged is not original, (
        "it: merge deve restituire un nuovo dict, non lo stesso oggetto\n"
        "en: merge must return a new dict, not the same object"
    )


def test_merge_without_occurrences():
    """it: se la coppia non compare il corpus resta uguale
    en: if the pair does not occur the corpus stays the same"""
    merged = merge(CLASSIC, ("x", "y"))
    assert merged == CLASSIC, (
        f"it: nessuna occorrenza di (x, y): il corpus deve restare uguale, ottenuto {merged}\n"
        f"en: no occurrence of (x, y): the corpus must stay the same, got {merged}"
    )


def test_train_classic_merges():
    """it: le prime 5 fusioni del corpus classico, con lo spareggio per prima comparsa
    en: the first 5 merges of the classic corpus, with the first-appearance tie rule"""
    merges = train(CLASSIC, 5)
    expected = [("e", "s"), ("es", "t"), ("est", "</w>"), ("l", "o"), ("lo", "w")]
    assert merges == expected, (
        f"it: fusioni attese {expected}, ottenute {merges}\n"
        f"en: expected merges {expected}, got {merges}"
    )


def test_train_stops_when_no_pair_repeats():
    """it: il corpus classico ha 15 fusioni in tutto; poi nessuna coppia compare due volte
    en: the classic corpus has 15 merges in all; after that no pair occurs twice"""
    merges = train(CLASSIC, 100)
    assert len(merges) == 15, (
        f"it: attese 15 fusioni, ottenute {len(merges)}\n"
        f"en: expected 15 merges, got {len(merges)}"
    )
    assert merges[-1] == ("lower", "</w>"), (
        f"it: l'ultima fusione deve essere (lower, </w>), ottenuta {merges[-1]}\n"
        f"en: the last merge must be (lower, </w>), got {merges[-1]}"
    )
    assert train({("a", "b", "</w>"): 1}, 5) == [], (
        "it: se nessuna coppia compare almeno 2 volte non ci sono fusioni\n"
        "en: if no pair occurs at least twice there are no merges"
    )


def test_train_overlap():
    """it: su a a a con frequenza 2 la prima fusione e' (a, a); poi (aa, a) conta 2
    en: on a a a with frequency 2 the first merge is (a, a); then (aa, a) counts 2"""
    merges = train({("a", "a", "a", "</w>"): 2}, 3)
    assert merges[:2] == [("a", "a"), ("aa", "a")], (
        f"it: attese (a, a) e poi (aa, a), ottenute {merges}\n"
        f"en: expected (a, a) and then (aa, a), got {merges}"
    )
