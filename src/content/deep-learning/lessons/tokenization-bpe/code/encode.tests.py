CLASSIC_MERGES = [
    ("e", "s"),
    ("es", "t"),
    ("est", "</w>"),
    ("l", "o"),
    ("lo", "w"),
    ("n", "e"),
    ("ne", "w"),
    ("new", "est</w>"),
    ("low", "</w>"),
    ("w", "i"),
    ("wi", "d"),
    ("wid", "est</w>"),
    ("low", "e"),
    ("lowe", "r"),
    ("lower", "</w>"),
]


def test_no_merges():
    """it: senza fusioni la parola e' l'elenco dei suoi caratteri più il marcatore
    en: without merges the word is the list of its characters plus the marker"""
    out = encode("low", [])
    assert out == ["l", "o", "w", "</w>"], (
        f"it: atteso ['l', 'o', 'w', '</w>'], ottenuto {out}\n"
        f"en: expected ['l', 'o', 'w', '</w>'], got {out}"
    )


def test_unseen_word():
    """it: lowest non e' nel corpus ma con 5 fusioni diventa low + est</w>
    en: lowest is not in the corpus but with 5 merges it becomes low + est</w>"""
    out = encode("lowest", CLASSIC_MERGES[:5])
    assert out == ["low", "est</w>"], (
        f"it: atteso ['low', 'est</w>'], ottenuto {out}\n"
        f"en: expected ['low', 'est</w>'], got {out}"
    )
    out = encode("lowest", CLASSIC_MERGES[:3])
    assert out == ["l", "o", "w", "est</w>"], (
        f"it: con 3 fusioni atteso ['l', 'o', 'w', 'est</w>'], ottenuto {out}\n"
        f"en: with 3 merges expected ['l', 'o', 'w', 'est</w>'], got {out}"
    )


def test_all_merges():
    """it: con tutte le 15 fusioni lower diventa un solo token e newer resta in 4
    en: with all 15 merges lower becomes one token and newer stays at 4"""
    out = encode("lower", CLASSIC_MERGES)
    assert out == ["lower</w>"], (
        f"it: atteso ['lower</w>'], ottenuto {out}\n"
        f"en: expected ['lower</w>'], got {out}"
    )
    out = encode("newer", CLASSIC_MERGES)
    assert out == ["new", "e", "r", "</w>"], (
        f"it: atteso ['new', 'e', 'r', '</w>'], ottenuto {out}\n"
        f"en: expected ['new', 'e', 'r', '</w>'], got {out}"
    )


def test_no_overlap():
    """it: a a a con la fusione (a, a) diventa aa a, non aa aa
    en: a a a with the merge (a, a) becomes aa a, not aa aa"""
    out = encode("aaa", [("a", "a")])
    assert out == ["aa", "a", "</w>"], (
        f"it: atteso ['aa', 'a', '</w>'], ottenuto {out}\n"
        f"en: expected ['aa', 'a', '</w>'], got {out}"
    )
    out = encode("aaaa", [("a", "a")])
    assert out == ["aa", "aa", "</w>"], (
        f"it: atteso ['aa', 'aa', '</w>'], ottenuto {out}\n"
        f"en: expected ['aa', 'aa', '</w>'], got {out}"
    )


def test_rank_order():
    """it: l'ordine delle fusioni conta: (b, c) prima di (a, b) dà a + bc, il contrario dà ab + c
    en: the order of the merges matters: (b, c) before (a, b) gives a + bc, the opposite gives ab + c"""
    out = encode("abc", [("b", "c"), ("a", "b")])
    assert out == ["a", "bc", "</w>"], (
        f"it: con (b, c) di rango 1 atteso ['a', 'bc', '</w>'], ottenuto {out}\n"
        f"en: with (b, c) at rank 1 expected ['a', 'bc', '</w>'], got {out}"
    )
    out = encode("abc", [("a", "b"), ("b", "c")])
    assert out == ["ab", "c", "</w>"], (
        f"it: con (a, b) di rango 1 atteso ['ab', 'c', '</w>'], ottenuto {out}\n"
        f"en: with (a, b) at rank 1 expected ['ab', 'c', '</w>'], got {out}"
    )


def test_merged_symbols_can_merge_again():
    """it: un simbolo nato da una fusione puo' essere fuso di nuovo più avanti
    en: a symbol born from a merge can be merged again later"""
    out = encode("aaaa", [("a", "a"), ("aa", "aa")])
    assert out == ["aaaa", "</w>"], (
        f"it: atteso ['aaaa', '</w>'], ottenuto {out}\n"
        f"en: expected ['aaaa', '</w>'], got {out}"
    )


def test_unknown_letters_stay():
    """it: le lettere mai viste restano simboli singoli (un tokenizzatore vero userebbe i byte)
    en: letters never seen stay single symbols (a real tokenizer would use bytes)"""
    out = encode("xyz", CLASSIC_MERGES)
    assert out == ["x", "y", "z", "</w>"], (
        f"it: atteso ['x', 'y', 'z', '</w>'], ottenuto {out}\n"
        f"en: expected ['x', 'y', 'z', '</w>'], got {out}"
    )


def test_does_not_modify_merges():
    """it: la lista delle fusioni non viene modificata
    en: the list of merges is not modified"""
    merges = [("w", "i"), ("e", "s"), ("b", "c"), ("a", "b")]
    snapshot = list(merges)
    encode("abcwiest", merges)
    assert merges == snapshot, (
        f"it: merges e' stata modificata: ora vale {merges}\n"
        f"en: merges was modified: it is now {merges}"
    )
