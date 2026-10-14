def test_output_size_lesson_example():
    """it: n = 32, k = 5, s = 2, p = 1 dà 15; senza padding e stride 1 vale n - k + 1
    en: n = 32, k = 5, s = 2, p = 1 gives 15; with no padding and stride 1 it is n - k + 1"""
    got = conv_output_size(32, 5, p=1, s=2)
    assert got == 15, (
        f"it: atteso 15 (floor(29/2) + 1), ottenuto {got}\n"
        f"en: expected 15 (floor(29/2) + 1), got {got}"
    )
    got = conv_output_size(28, 3)
    assert got == 26, (
        f"it: senza padding atteso 28 - 3 + 1 = 26, ottenuto {got}\n"
        f"en: with no padding expected 28 - 3 + 1 = 26, got {got}"
    )


def test_same_padding():
    """it: con s = 1 e p = d(k-1)/2 la dimensione resta n; con stride s diventa ceil(n/s)
    en: with s = 1 and p = d(k-1)/2 the size stays n; with stride s it becomes ceil(n/s)"""
    for n in (7, 16, 25, 32):
        for k, d in ((3, 1), (5, 1), (3, 2), (7, 1), (5, 2)):
            p = d * (k - 1) // 2
            got = conv_output_size(n, k, p=p, d=d)
            assert got == n, (
                f"it: n={n}, k={k}, d={d}, p={p}: atteso {n}, ottenuto {got}\n"
                f"en: n={n}, k={k}, d={d}, p={p}: expected {n}, got {got}"
            )
    assert conv_output_size(25, 3, p=1, s=2) == 13, (
        "it: con n = 25, k = 3, p = 1, s = 2 atteso 13 = ceil(25/2)\n"
        "en: with n = 25, k = 3, p = 1, s = 2 expected 13 = ceil(25/2)"
    )


def test_dilation_uses_effective_kernel():
    """it: la dilatazione allarga il kernel a d(k-1) + 1 celle
    en: dilation widens the kernel to d(k-1) + 1 cells"""
    got = conv_output_size(32, 3, d=4)
    assert got == 24, (
        f"it: n = 32, k = 3, d = 4: il kernel efficace è 9, atteso 32 - 9 + 1 = 24, ottenuto {got}\n"
        f"en: n = 32, k = 3, d = 4: the effective kernel is 9, expected 32 - 9 + 1 = 24, got {got}"
    )
    got = conv_output_size(10, 3, p=1, s=3, d=2)
    assert got == 3, (
        f"it: n = 10, k = 3, p = 1, s = 3, d = 2: atteso floor(7/3) + 1 = 3, ottenuto {got}\n"
        f"en: n = 10, k = 3, p = 1, s = 3, d = 2: expected floor(7/3) + 1 = 3, got {got}"
    )


def test_output_size_rounds_down_and_is_an_int():
    """it: l'avanzo si scarta (floor) e il risultato è un intero
    en: the remainder is dropped (floor) and the result is an integer"""
    got = conv_output_size(8, 3, s=2)
    assert got == 3 and isinstance(got, int), (
        f"it: n = 8, k = 3, s = 2: (8 - 3)/2 = 2.5 si arrotonda per difetto, atteso l'intero 3, ottenuto {got!r}\n"
        f"en: n = 8, k = 3, s = 2: (8 - 3)/2 = 2.5 rounds down, expected the integer 3, got {got!r}"
    )
    got = conv_output_size(9, 4, s=3)
    assert got == 2, (
        f"it: n = 9, k = 4, s = 3: floor(5/3) + 1 = 2, ottenuto {got}\n"
        f"en: n = 9, k = 4, s = 3: floor(5/3) + 1 = 2, got {got}"
    )


def test_output_size_empty_when_kernel_does_not_fit():
    """it: se il kernel non entra l'uscita è 0, mai negativa e mai 1
    en: if the kernel does not fit the output is 0, never negative and never 1"""
    cases = [(6, 7, 0, 1, 1), (6, 7, 0, 2, 1), (3, 7, 0, 2, 1), (4, 3, 0, 1, 3)]
    for n, k, p, s, d in cases:
        got = conv_output_size(n, k, p=p, s=s, d=d)
        assert got == 0, (
            f"it: n={n}, k={k}, p={p}, s={s}, d={d}: il kernel non entra, atteso 0, ottenuto {got}\n"
            f"en: n={n}, k={k}, p={p}, s={s}, d={d}: the kernel does not fit, expected 0, got {got}"
        )
    assert conv_output_size(6, 7, p=1) == 2, (
        "it: con p = 1 l'ingresso diventa 8 e l'uscita 2\n"
        "en: with p = 1 the input becomes 8 and the output 2"
    )


def test_receptive_field_plain_and_strided():
    """it: tre strati 3x3 danno r = 7; con stride 2 nel primo strato r = 11, nell'ultimo r = 7
    en: three 3x3 layers give r = 7; with stride 2 in the first layer r = 11, in the last r = 7"""
    got = receptive_field([(3, 1, 1)] * 3)
    assert tuple(got) == (7, 1), (
        f"it: tre strati 3x3 senza stride: atteso (7, 1), ottenuto {got}\n"
        f"en: three plain 3x3 layers: expected (7, 1), got {got}"
    )
    got = receptive_field([(3, 2, 1), (3, 1, 1), (3, 1, 1)])
    assert tuple(got) == (11, 2), (
        f"it: stride 2 nel primo strato: atteso (11, 2), ottenuto {got}\n"
        f"en: stride 2 in the first layer: expected (11, 2), got {got}"
    )
    got = receptive_field([(3, 1, 1), (3, 1, 1), (3, 2, 1)])
    assert tuple(got) == (7, 2), (
        f"it: stride 2 nell'ultimo strato non cambia r: atteso (7, 2), ottenuto {got}\n"
        f"en: stride 2 in the last layer does not change r: expected (7, 2), got {got}"
    )


def test_receptive_field_lesson_stack_and_dilation():
    """it: la pila dell'esercizio (3,1,1), (3,2,1), (3,1,2) ha r = 13; dilatazioni 1, 2, 4 danno 15
    en: the exercise stack (3,1,1), (3,2,1), (3,1,2) has r = 13; dilations 1, 2, 4 give 15"""
    got = receptive_field([(3, 1, 1), (3, 2, 1), (3, 1, 2)])
    assert tuple(got) == (13, 2), (
        f"it: atteso (13, 2), ottenuto {got}\n"
        f"en: expected (13, 2), got {got}"
    )
    got = receptive_field([(3, 1, 1), (3, 1, 2), (3, 1, 4)])
    assert tuple(got) == (15, 1), (
        f"it: dilatazioni 1, 2, 4: atteso (15, 1), ottenuto {got}\n"
        f"en: dilations 1, 2, 4: expected (15, 1), got {got}"
    )
    assert tuple(receptive_field([(5, 1, 1), (3, 2, 1), (3, 2, 1)])) == (11, 4), (
        "it: (5,1,1), (3,2,1), (3,2,1): atteso (11, 4)\n"
        "en: (5,1,1), (3,2,1), (3,2,1): expected (11, 4)"
    )
    assert tuple(receptive_field([])) == (1, 1), (
        "it: senza strati r = 1 e j = 1\n"
        "en: with no layers r = 1 and j = 1"
    )


def test_receptive_field_does_not_modify_its_input():
    """it: la lista degli strati non va modificata
    en: the list of layers must not be modified"""
    layers = [(3, 2, 1), (3, 1, 2)]
    receptive_field(layers)
    receptive_cells(layers)
    assert layers == [(3, 2, 1), (3, 1, 2)], (
        f"it: la lista è cambiata: {layers}\n"
        f"en: the list was modified: {layers}"
    )


def test_receptive_cells_gridding():
    """it: tre strati con d = 2 vedono 7 celle su 13; con d = 1, 2, 4 le 15 celle sono tutte viste
    en: three layers with d = 2 see 7 of 13 cells; with d = 1, 2, 4 all 15 cells are seen"""
    got = receptive_cells([(3, 1, 2)] * 3)
    assert isinstance(got, list), (
        f"it: serve una lista ordinata, ottenuto {type(got).__name__}\n"
        f"en: a sorted list is expected, got {type(got).__name__}"
    )
    assert got == [0, 2, 4, 6, 8, 10, 12], (
        f"it: d = 2, 2, 2: atteso [0, 2, ..., 12] (7 celle), ottenuto {got}\n"
        f"en: d = 2, 2, 2: expected [0, 2, ..., 12] (7 cells), got {got}"
    )
    got = receptive_cells([(3, 1, 1), (3, 1, 2), (3, 1, 4)])
    assert got == list(range(15)), (
        f"it: d = 1, 2, 4: atteso le 15 celle 0..14, ottenuto {got}\n"
        f"en: d = 1, 2, 4: expected all 15 cells 0..14, got {got}"
    )
    got = receptive_cells([(3, 1, 2), (3, 1, 2), (3, 1, 1)])
    assert got == list(range(11)), (
        f"it: d = 2, 2, 1: un ultimo strato con d = 1 riempie i buchi, atteso 0..10, ottenuto {got}\n"
        f"en: d = 2, 2, 1: a last layer with d = 1 fills the holes, expected 0..10, got {got}"
    )


def test_receptive_cells_match_the_field_with_strides():
    """it: con stride l'estensione delle celle coincide con r e non ci sono doppioni
    en: with strides the extent of the cells equals r and there are no duplicates"""
    stacks = [
        [(3, 2, 1), (3, 1, 1), (3, 1, 1)],
        [(3, 1, 1), (3, 2, 1), (3, 1, 2)],
        [(5, 1, 1), (3, 2, 1), (3, 2, 1)],
        [(3, 1, 1), (3, 1, 1), (3, 2, 1)],
    ]
    for stack in stacks:
        cells = receptive_cells(stack)
        r, _ = receptive_field(stack)
        assert cells == sorted(set(cells)), (
            f"it: {stack}: le celle devono essere ordinate e senza doppioni, ottenuto {cells}\n"
            f"en: {stack}: cells must be sorted and unique, got {cells}"
        )
        assert cells[-1] - cells[0] + 1 == r, (
            f"it: {stack}: estensione {cells[-1] - cells[0] + 1}, ma r = {r}\n"
            f"en: {stack}: extent {cells[-1] - cells[0] + 1}, but r = {r}"
        )
    got = receptive_cells([(3, 2, 1), (3, 1, 1), (3, 1, 1)])
    assert got == list(range(11)), (
        f"it: stride 2 nel primo strato: atteso 0..10, ottenuto {got}\n"
        f"en: stride 2 in the first layer: expected 0..10, got {got}"
    )
