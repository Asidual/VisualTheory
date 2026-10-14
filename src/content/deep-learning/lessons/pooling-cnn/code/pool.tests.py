import numpy as np

def make_map():
    return np.array([[1, 3, 2, 0], [4, 2, 1, 1], [0, 1, 5, 2], [2, 0, 3, 4]], dtype=float)


def test_max_example():
    """it: sulla mappa 4x4 della lezione il max pooling 2x2 dà [[4, 2], [2, 5]]
    en: on the lesson's 4x4 map, 2x2 max pooling gives [[4, 2], [2, 5]]"""
    out = pool2d(make_map(), 2, "max")
    assert np.shape(out) == (2, 2), (
        f"it: forma attesa (2, 2), ottenuta {np.shape(out)}\n"
        f"en: expected shape (2, 2), got {np.shape(out)}"
    )
    assert np.allclose(out, [[4, 2], [2, 5]]), (
        f"it: atteso [[4, 2], [2, 5]], ottenuto {out.tolist()}\n"
        f"en: expected [[4, 2], [2, 5]], got {out.tolist()}"
    )


def test_avg_example():
    """it: sulla stessa mappa l'average pooling 2x2 dà [[2.5, 1], [0.75, 3.5]]
    en: on the same map, 2x2 average pooling gives [[2.5, 1], [0.75, 3.5]]"""
    out = pool2d(make_map(), 2, "avg")
    assert np.allclose(out, [[2.5, 1], [0.75, 3.5]]), (
        f"it: atteso [[2.5, 1], [0.75, 3.5]], ottenuto {np.asarray(out).tolist()}\n"
        f"en: expected [[2.5, 1], [0.75, 3.5]], got {np.asarray(out).tolist()}"
    )


def test_negative_values():
    """it: il massimo di finestre tutte negative resta negativo (non si parte da 0)
    en: the max of all-negative windows stays negative (do not start from 0)"""
    B = make_map() - 6
    out = pool2d(B, 2, "max")
    assert np.allclose(out, [[-2, -4], [-4, -1]]), (
        f"it: atteso [[-2, -4], [-4, -1]], ottenuto {np.asarray(out).tolist()}\n"
        f"en: expected [[-2, -4], [-4, -1]], got {np.asarray(out).tolist()}"
    )
    out = pool2d(B, 2, "avg")
    assert np.allclose(out, [[-3.5, -5], [-5.25, -2.5]]), (
        f"it: media attesa [[-3.5, -5], [-5.25, -2.5]], ottenuta {np.asarray(out).tolist()}\n"
        f"en: expected average [[-3.5, -5], [-5.25, -2.5]], got {np.asarray(out).tolist()}"
    )


def test_rectangular_and_window_3():
    """it: funziona su matrici non quadrate e con q = 3
    en: works on non-square matrices and with q = 3"""
    X = np.arange(24, dtype=float).reshape(4, 6)
    out = pool2d(X, 2, "max")
    assert np.shape(out) == (2, 3), (
        f"it: per 4x6 con q = 2 la forma deve essere (2, 3), ottenuta {np.shape(out)}\n"
        f"en: for 4x6 with q = 2 the shape must be (2, 3), got {np.shape(out)}"
    )
    assert np.allclose(out, [[7, 9, 11], [19, 21, 23]]), (
        f"it: atteso [[7, 9, 11], [19, 21, 23]], ottenuto {np.asarray(out).tolist()}\n"
        f"en: expected [[7, 9, 11], [19, 21, 23]], got {np.asarray(out).tolist()}"
    )
    Y = np.arange(36, dtype=float).reshape(6, 6)
    assert np.allclose(pool2d(Y, 3, "max"), [[14, 17], [32, 35]]), (
        "it: con q = 3 il massimo delle quattro finestre di arange(36).reshape(6, 6) deve essere [[14, 17], [32, 35]]\n"
        "en: with q = 3 the maxima of the four windows of arange(36).reshape(6, 6) must be [[14, 17], [32, 35]]"
    )
    assert np.allclose(pool2d(Y, 3, "avg"), [[7, 10], [25, 28]]), (
        "it: con q = 3 le medie devono essere [[7, 10], [25, 28]]\n"
        "en: with q = 3 the averages must be [[7, 10], [25, 28]]"
    )


def test_extra_rows_and_columns_are_ignored():
    """it: se la dimensione non è multipla di q, le righe e colonne in eccesso si ignorano
    en: if a size is not a multiple of q, the extra rows and columns are ignored"""
    X = np.ones((5, 5))
    X[4, :] = 99
    X[:, 4] = 99
    out = pool2d(X, 2, "max")
    assert np.shape(out) == (2, 2), (
        f"it: per 5x5 con q = 2 la forma deve essere (2, 2), ottenuta {np.shape(out)}\n"
        f"en: for 5x5 with q = 2 the shape must be (2, 2), got {np.shape(out)}"
    )
    assert np.allclose(out, 1), (
        "it: l'ultima riga e l'ultima colonna (valori 99) non appartengono a nessuna finestra completa\n"
        "en: the last row and column (values 99) belong to no complete window"
    )


def test_input_is_not_modified():
    """it: l'ingresso non viene modificato
    en: the input is not modified"""
    X = make_map()
    pool2d(X, 2, "max")
    pool2d(X, 2, "avg")
    assert np.array_equal(X, make_map()), (
        f"it: x è cambiato in {X.tolist()}: lavora su copie o su nuove matrici\n"
        f"en: x changed to {X.tolist()}: work on copies or new arrays"
    )


def test_unknown_mode():
    """it: un mode sconosciuto solleva ValueError
    en: an unknown mode raises ValueError"""
    try:
        pool2d(make_map(), 2, "median")
    except ValueError:
        return
    assert False, (
        "it: pool2d(make_map(), 2, 'median') deve sollevare ValueError, invece ha restituito un risultato\n"
        "en: pool2d(make_map(), 2, 'median') must raise ValueError, but it returned a result"
    )


def test_shift_by_one_column():
    """it: spostando A di una colonna a destra, il max pooling conserva 3 valori su 4 e la media nessuno
    en: shifting A one column to the right, max pooling keeps 3 values out of 4 and the average none"""
    A = make_map()
    S = np.zeros_like(A)
    S[:, 1:] = A[:, :-1]
    same_max = int(np.sum(np.isclose(pool2d(make_map(), 2, "max"), pool2d(S, 2, "max"))))
    same_avg = int(np.sum(np.isclose(pool2d(make_map(), 2, "avg"), pool2d(S, 2, "avg"))))
    assert same_max == 3, (
        f"it: con il massimo restano uguali {same_max} valori su 4, attesi 3\n"
        f"en: with the max, {same_max} values out of 4 stay equal, expected 3"
    )
    assert same_avg == 0, (
        f"it: con la media restano uguali {same_avg} valori su 4, attesi 0\n"
        f"en: with the average, {same_avg} values out of 4 stay equal, expected 0"
    )
