def test_keys_and_total_add_up():
    """it: il dizionario ha le quattro chiavi e 'total' è la somma delle tre parti
    en: the dictionary has the four keys and 'total' is the sum of the three parts"""
    r = block_params(16)
    assert set(r) == {"attention", "mlp", "layernorm", "total"}, (
        f"it: chiavi attese attention, mlp, layernorm, total; trovate {sorted(r)}\n"
        f"en: expected the keys attention, mlp, layernorm, total; found {sorted(r)}"
    )
    assert r["total"] == r["attention"] + r["mlp"] + r["layernorm"], (
        "it: total deve essere attention + mlp + layernorm\n"
        "en: total must be attention + mlp + layernorm"
    )


def test_with_biases_d16():
    """it: d = 16 con bias: attenzione 1088, MLP 2128, LayerNorm 64, totale 3280
    en: d = 16 with biases: attention 1088, MLP 2128, LayerNorm 64, total 3280"""
    r = block_params(16)
    got = (r["attention"], r["mlp"], r["layernorm"], r["total"])
    assert got == (1088, 2128, 64, 3280), (
        f"it: attesi (1088, 2128, 64, 3280), ottenuti {got}\n"
        f"en: expected (1088, 2128, 64, 3280), got {got}"
    )


def test_without_biases_d16():
    """it: d = 16 senza bias: 1024 + 2048 + 32 = 3104
    en: d = 16 without biases: 1024 + 2048 + 32 = 3104"""
    r = block_params(16, bias=False)
    got = (r["attention"], r["mlp"], r["layernorm"], r["total"])
    assert got == (1024, 2048, 32, 3104), (
        f"it: attesi (1024, 2048, 32, 3104), ottenuti {got}\n"
        f"en: expected (1024, 2048, 32, 3104), got {got}"
    )


def test_gpt2_small():
    """it: GPT-2 small (d = 768) ha 7087872 parametri per blocco con bias e LayerNorm
    en: GPT-2 small (d = 768) has 7087872 parameters per block with biases and LayerNorm"""
    total = block_params(768)["total"]
    assert total == 7087872, (
        f"it: atteso 7087872, ottenuto {total}\n"
        f"en: expected 7087872, got {total}"
    )


def test_closed_formulas_for_several_sizes():
    """it: 12 d^2 + 13 d con i bias e 12 d^2 + 2 d senza, per più valori di d (nessun valore scritto a mano per un solo d)
    en: 12 d^2 + 13 d with biases and 12 d^2 + 2 d without, for several d (no value hard-coded for a single d)"""
    for d in (1, 2, 5, 64, 100, 1024):
        with_bias = block_params(d)["total"]
        without = block_params(d, bias=False)["total"]
        assert with_bias == 12 * d * d + 13 * d, (
            f"it: con d = {d} atteso {12 * d * d + 13 * d}, ottenuto {with_bias}\n"
            f"en: with d = {d} expected {12 * d * d + 13 * d}, got {with_bias}"
        )
        assert without == 12 * d * d + 2 * d, (
            f"it: senza bias e con d = {d} atteso {12 * d * d + 2 * d}, ottenuto {without}\n"
            f"en: without biases and with d = {d} expected {12 * d * d + 2 * d}, got {without}"
        )


def test_other_mlp_width():
    """it: con d = 16 e d_ff = 32 l'MLP ha 2*16*32 + 32 + 16 = 1072 parametri (con bias) e 1024 (senza)
    en: with d = 16 and d_ff = 32 the MLP has 2*16*32 + 32 + 16 = 1072 parameters (with biases) and 1024 (without)"""
    assert block_params(16, d_ff=32)["mlp"] == 1072, (
        f"it: atteso 1072, ottenuto {block_params(16, d_ff=32)['mlp']}\n"
        f"en: expected 1072, got {block_params(16, d_ff=32)['mlp']}"
    )
    assert block_params(16, d_ff=32, bias=False)["mlp"] == 1024, (
        f"it: atteso 1024 senza bias, ottenuto {block_params(16, d_ff=32, bias=False)['mlp']}\n"
        f"en: expected 1024 without biases, got {block_params(16, d_ff=32, bias=False)['mlp']}"
    )
    assert block_params(16, d_ff=32)["total"] == 2224, (
        f"it: atteso totale 2224, ottenuto {block_params(16, d_ff=32)['total']}\n"
        f"en: expected total 2224, got {block_params(16, d_ff=32)['total']}"
    )
