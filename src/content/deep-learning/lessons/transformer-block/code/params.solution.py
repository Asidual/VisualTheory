def block_params(d, d_ff=None, bias=True):
    """it: parametri di un blocco Transformer (attenzione + MLP + due LayerNorm). Restituisce un dizionario
    con le chiavi 'attention', 'mlp', 'layernorm' e 'total'.
    en: parameters of one Transformer block (attention + MLP + two LayerNorms). Returns a dictionary
    with the keys 'attention', 'mlp', 'layernorm' and 'total'.

    d:      dimensione del modello / model dimension
    d_ff:   larghezza dell'MLP (default 4*d) / MLP width (default 4*d)
    bias:   True = ogni lineare ha il bias e ogni LayerNorm ha gamma e beta;
            False = nessun bias e solo gamma / True = every linear has a bias and every LayerNorm has gamma and beta;
            False = no biases and only gamma
    """
    if d_ff is None:
        d_ff = 4 * d
    attention = 4 * d * d + (4 * d if bias else 0)
    mlp = 2 * d * d_ff + ((d_ff + d) if bias else 0)
    layernorm = 2 * (2 * d if bias else d)
    return {
        "attention": attention,
        "mlp": mlp,
        "layernorm": layernorm,
        "total": attention + mlp + layernorm,
    }


# Prova: GPT-2 small / Try it: GPT-2 small
print(block_params(768))
print(block_params(768, bias=False))
