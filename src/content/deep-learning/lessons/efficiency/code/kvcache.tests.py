GIB = 2**30


def test_llama2_7b():
    """it: Llama 2 7B (32 strati, 32 teste di query e 32 di K/V, d = 4096), 4096 token, 16 bit: esattamente 2 GiB
    en: Llama 2 7B (32 layers, 32 query heads and 32 K/V heads, d = 4096), 4096 tokens, 16 bits: exactly 2 GiB"""
    got = kv_cache_bytes(32, 32, 32, 4096, 4096)
    assert got == 2 * GIB, (
        f"it: atteso 2 GiB = {2 * GIB} byte, ottenuto {got}. Hai contato sia le chiavi sia i valori (fattore 2)?\n"
        f"en: expected 2 GiB = {2 * GIB} bytes, got {got}. Did you count both keys and values (factor 2)?"
    )


def test_llama2_70b_uses_kv_heads_not_query_heads():
    """it: Llama 2 70B (80 strati, 64 teste di query, 8 di K/V, d = 8192), 4096 token: 1.25 GiB, non 10 GiB
    en: Llama 2 70B (80 layers, 64 query heads, 8 K/V heads, d = 8192), 4096 tokens: 1.25 GiB, not 10 GiB"""
    got = kv_cache_bytes(80, 64, 8, 8192, 4096)
    assert got != 10 * GIB, (
        "it: 10 GiB è il risultato con 64 teste K/V: nella GQA contano le teste di chiavi e valori (8), non quelle di query (64)\n"
        "en: 10 GiB is the result with 64 K/V heads: in GQA what counts is the number of key and value heads (8), not the query heads (64)"
    )
    assert got == 1.25 * GIB, (
        f"it: atteso 1.25 GiB = {1.25 * GIB} byte, ottenuto {got}. Ricorda d_head = d_model / n_heads (qui 128)\n"
        f"en: expected 1.25 GiB = {1.25 * GIB} bytes, got {got}. Remember d_head = d_model / n_heads (here 128)"
    )


def test_gqa_divides_the_cache():
    """it: con la stessa architettura, 64 teste di query e 8 di K/V la cache è 8 volte più piccola che con 64 K/V
    en: with the same architecture, 64 query heads and 8 K/V heads give a cache 8 times smaller than 64 K/V heads"""
    mha = kv_cache_bytes(80, 64, 64, 8192, 1000)
    gqa = kv_cache_bytes(80, 64, 8, 8192, 1000)
    mqa = kv_cache_bytes(80, 64, 1, 8192, 1000)
    assert mqa > 0 and gqa > 0, (
        "it: la cache deve essere positiva: con 0 byte i rapporti sarebbero banalmente giusti\n"
        "en: the cache must be positive: with 0 bytes the ratios would be trivially right"
    )
    assert mha == 8 * gqa and mha == 64 * mqa, (
        f"it: attesi rapporti 8 e 64, ottenuti {mha / gqa} e {mha / mqa}\n"
        f"en: expected ratios 8 and 64, got {mha / gqa} and {mha / mqa}"
    )


def test_linear_in_tokens_batch_and_bytes():
    """it: la cache è proporzionale ai token, al batch e ai byte per valore (l'impostazione predefinita è 2 byte)
    en: the cache is proportional to the tokens, the batch and the bytes per value (the default is 2 bytes)"""
    base = kv_cache_bytes(4, 8, 2, 512, 100)
    assert kv_cache_bytes(4, 8, 2, 512, 300) == 3 * base, (
        "it: triplicando i token la cache deve triplicare\n"
        "en: with three times the tokens the cache must triple"
    )
    assert kv_cache_bytes(4, 8, 2, 512, 100, batch=5) == 5 * base, (
        "it: con batch 5 la cache deve essere 5 volte più grande\n"
        "en: with batch 5 the cache must be 5 times larger"
    )
    assert kv_cache_bytes(4, 8, 2, 512, 100, bytes_per_value=1) * 2 == base, (
        "it: a 8 bit (1 byte per valore) la cache deve essere la metà di quella a 16 bit\n"
        "en: at 8 bits (1 byte per value) the cache must be half of the 16-bit one"
    )
    # by hand: 2 * 4 layers * 2 kv heads * (512 // 8 = 64) * 100 tokens * 1 * 2 bytes
    assert base == 2 * 4 * 2 * 64 * 100 * 2, (
        f"it: atteso {2 * 4 * 2 * 64 * 100 * 2}, ottenuto {base}\n"
        f"en: expected {2 * 4 * 2 * 64 * 100 * 2}, got {base}"
    )
