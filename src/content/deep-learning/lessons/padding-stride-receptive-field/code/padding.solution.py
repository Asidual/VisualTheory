def conv_output_size(n, k, p=0, s=1, d=1):
    """it: lato dell'uscita di una convoluzione: max(0, floor((n + 2p - d(k-1) - 1) / s) + 1).
    en: output side of a convolution: max(0, floor((n + 2p - d(k-1) - 1) / s) + 1).

    n: ingresso / input size    k: kernel    p: padding    s: stride    d: dilatazione / dilation
    """
    numerator = n + 2 * p - d * (k - 1) - 1
    return max(0, numerator // s + 1)  # // arrotonda per difetto anche i negativi / // floors negatives too


def receptive_field(layers):
    """it: campo recettivo r e salto j dell'ultimo strato; layers è una lista di tuple (k, s, d).
    en: receptive field r and jump j of the last layer; layers is a list of (k, s, d) tuples.
    """
    r, j = 1, 1
    for k, s, d in layers:
        r = r + (k - 1) * d * j  # usa il salto PRIMA di questo strato / uses the jump BEFORE this layer
        j = j * s
    return r, j


def receptive_cells(layers):
    """it: scostamenti (in pixel di ingresso) delle celle che influenzano un'uscita, in ordine crescente, senza doppioni.
    en: offsets (in input pixels) of the cells that influence one output, in increasing order, without duplicates.
    """
    cells = {0}
    j = 1
    for k, s, d in layers:
        cells = {c + u * d * j for c in cells for u in range(k)}
        j = j * s
    return sorted(cells)


# Prova / Try it: n = 32, k = 5, s = 2, p = 1
print(conv_output_size(32, 5, p=1, s=2))
# Tre strati / three layers: (k, s, d)
stack = [(3, 1, 1), (3, 2, 1), (3, 1, 2)]
print(receptive_field(stack))
print(receptive_cells([(3, 1, 2), (3, 1, 2), (3, 1, 2)]))
