def kv_cache_bytes(layers, n_heads, n_kv_heads, d_model, tokens, batch=1, bytes_per_value=2):
    """it: byte della KV cache di un Transformer con attenzione a gruppi.
    en: bytes of the KV cache of a Transformer with grouped attention.

    layers:          L, numero di blocchi / number of blocks
    n_heads:         h, teste di query / query heads
    n_kv_heads:      h_kv, teste di chiavi e valori / key and value heads
    d_model:         d, dimensione dei vettori / size of the vectors (d_k = d / h)
    tokens:          n, token nella cache / tokens in the cache
    batch:           B, sequenze servite insieme / sequences served together
    bytes_per_value: c, byte per ogni valore (2 = 16 bit) / bytes per stored value (2 = 16 bits)
    """
    d_head = d_model // n_heads
    # TODO: bytes = (K and V) * layers * (heads that have K/V) * d_head * tokens * batch * bytes_per_value
    # TODO: byte = (K e V) * strati * (teste che hanno K/V) * d_head * token * batch * byte_per_valore
    return 0


# Prova: Llama 2 7B (32 strati, 32 teste, d = 4096), 4096 token, 16 bit / Try it: Llama 2 7B, 4096 tokens, 16 bits
b = kv_cache_bytes(32, 32, 32, 4096, 4096)
print(b, "byte =", b / 2**30, "GiB")
