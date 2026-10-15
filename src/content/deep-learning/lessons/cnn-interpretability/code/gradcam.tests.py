def close(a, b, tol=1e-9):
    return abs(a - b) <= tol


def same_map(got, want):
    if len(got) != len(want) or any(len(r) != len(q) for r, q in zip(got, want)):
        return False
    return all(close(x, y) for r, q in zip(got, want) for x, y in zip(r, q))


def test_worked_example():
    """it: l'esempio svolto a mano: alpha = (0.2, -0.25) e mappa [[0.2, 0], [0.15, 0.2]]
    en: the hand-worked example: alpha = (0.2, -0.25) and map [[0.2, 0], [0.15, 0.2]]"""
    A = [[[1, 0], [2, 1]], [[0, 3], [1, 0]]]
    G = [[[0.2, 0.4], [0.0, 0.2]], [[-0.5, -0.1], [-0.3, -0.1]]]
    got = grad_cam(A, G)
    want = [[0.2, 0.0], [0.15, 0.2]]
    assert same_map(got, want), (
        f"it: attesa {want}, ottenuta {got}\n"
        f"en: expected {want}, got {got}"
    )


def test_relu():
    """it: le celle con somma negativa diventano 0 (nell'esempio la cella (0, 1) vale -0.75 prima della ReLU)
    en: cells with a negative sum become 0 (in the example cell (0, 1) is -0.75 before the ReLU)"""
    A = [[[1, 0], [2, 1]], [[0, 3], [1, 0]]]
    G = [[[0.2, 0.4], [0.0, 0.2]], [[-0.5, -0.1], [-0.3, -0.1]]]
    got = grad_cam(A, G)
    assert all(v >= 0 for row in got for v in row), (
        f"it: la mappa contiene valori negativi: {got}. Manca la ReLU?\n"
        f"en: the map has negative values: {got}. Is the ReLU missing?"
    )
    assert got[0][1] == 0, (
        f"it: la cella (0, 1) doveva valere 0, vale {got[0][1]}\n"
        f"en: cell (0, 1) should be 0, it is {got[0][1]}"
    )


def test_mean_not_sum():
    """it: alpha è la MEDIA del gradiente, non la somma: con gradiente 1 ovunque la mappa è uguale ad A
    en: alpha is the MEAN of the gradient, not the sum: with gradient 1 everywhere the map equals A"""
    A = [[[1, 2], [3, 4]]]
    G = [[[1, 1], [1, 1]]]
    got = grad_cam(A, G)
    assert same_map(got, [[1, 2], [3, 4]]), (
        f"it: attesa [[1, 2], [3, 4]], ottenuta {got}. Hai sommato invece di fare la media?\n"
        f"en: expected [[1, 2], [3, 4]], got {got}. Did you sum instead of averaging?"
    )


def test_weights_come_from_gradients():
    """it: i pesi alpha vengono dai gradienti: un canale con gradiente nullo non conta, per quanto sia attivo
    en: the weights alpha come from the gradients: a channel with zero gradient does not count, however active"""
    A = [[[5, 5], [5, 5]], [[1, 0], [0, 1]]]
    G = [[[0, 0], [0, 0]], [[1, 1], [1, 1]]]
    got = grad_cam(A, G)
    assert same_map(got, [[1, 0], [0, 1]]), (
        f"it: attesa [[1, 0], [0, 1]], ottenuta {got}. Stai pesando con le attivazioni invece che con i gradienti?\n"
        f"en: expected [[1, 0], [0, 1]], got {got}. Are you weighting by the activations instead of the gradients?"
    )


def test_negative_weight_suppresses():
    """it: un canale con alpha negativo toglie evidenza prima della ReLU
    en: a channel with a negative alpha removes evidence before the ReLU"""
    A = [[[2, 2], [2, 2]], [[3, 0], [0, 3]]]
    G = [[[-1, -1], [-1, -1]], [[1, 1], [1, 1]]]
    got = grad_cam(A, G)
    assert same_map(got, [[1, 0], [0, 1]]), (
        f"it: attesa [[1, 0], [0, 1]] (3 - 2 = 1 sulla diagonale, -2 fuori), ottenuta {got}\n"
        f"en: expected [[1, 0], [0, 1]] (3 - 2 = 1 on the diagonal, -2 off it), got {got}"
    )


def test_non_square_and_inputs_untouched():
    """it: funziona con mappe 2 x 3 e non modifica gli ingressi
    en: works with 2 x 3 maps and leaves its inputs untouched"""
    A = [[[1, 2, 3], [4, 5, 6]]]
    G = [[[2, 2, 2], [2, 2, 2]]]
    got = grad_cam(A, G)
    assert same_map(got, [[2, 4, 6], [8, 10, 12]]), (
        f"it: attesa [[2, 4, 6], [8, 10, 12]], ottenuta {got}\n"
        f"en: expected [[2, 4, 6], [8, 10, 12]], got {got}"
    )
    assert A == [[[1, 2, 3], [4, 5, 6]]] and G == [[[2, 2, 2], [2, 2, 2]]], (
        "it: hai modificato activations o gradients\n"
        "en: you modified activations or gradients"
    )
