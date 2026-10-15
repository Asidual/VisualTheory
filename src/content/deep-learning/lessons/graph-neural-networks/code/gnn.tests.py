import numpy as np

S = 1 / np.sqrt(6)
# A_hat of the path 0 - 1 - 2: degrees with self-loop (2, 3, 2)
A_HAT_PATH3 = np.array([[1 / 2, S, 0.0], [S, 1 / 3, S], [0.0, S, 1 / 2]])


def test_path_of_three_nodes():
    """it: per il cammino 0-1-2 la matrice è [[1/2, 1/sqrt(6), 0], [1/sqrt(6), 1/3, 1/sqrt(6)], [0, 1/sqrt(6), 1/2]]
    en: for the path 0-1-2 the matrix is [[1/2, 1/sqrt(6), 0], [1/sqrt(6), 1/3, 1/sqrt(6)], [0, 1/sqrt(6), 1/2]]"""
    A_hat = np.asarray(normalized_adjacency([(0, 1), (1, 2)], 3), dtype=float)
    assert A_hat.shape == (3, 3), (
        f"it: la forma attesa è (3, 3), ottenuta {A_hat.shape}\n"
        f"en: expected shape (3, 3), got {A_hat.shape}"
    )
    assert np.allclose(A_hat, A_HAT_PATH3, atol=1e-8), (
        f"it: atteso\n{np.round(A_HAT_PATH3, 4)}\nottenuto\n{np.round(A_hat, 4)}\n"
        f"en: expected\n{np.round(A_HAT_PATH3, 4)}\ngot\n{np.round(A_hat, 4)}"
    )


def test_self_loops():
    """it: la diagonale vale 1 / (grado + 1): il nodo ascolta anche sé stesso
    en: the diagonal is 1 / (degree + 1): a node also hears itself"""
    A_hat = np.asarray(normalized_adjacency([(0, 1), (1, 2)], 3), dtype=float)
    assert np.allclose(np.diag(A_hat), [1 / 2, 1 / 3, 1 / 2], atol=1e-8), (
        f"it: diagonale attesa (1/2, 1/3, 1/2), ottenuta {np.round(np.diag(A_hat), 4)}: hai aggiunto A + I?\n"
        f"en: expected diagonal (1/2, 1/3, 1/2), got {np.round(np.diag(A_hat), 4)}: did you add A + I?"
    )


def test_symmetric_normalisation_not_row_normalisation():
    """it: la normalizzazione è simmetrica: le righe NON sommano a 1 (la media sarebbe D^-1 A)
    en: the normalization is symmetric: the rows do NOT sum to 1 (the mean would be D^-1 A)"""
    A_hat = np.asarray(normalized_adjacency([(0, 1), (1, 2)], 3), dtype=float)
    assert np.allclose(A_hat, A_hat.T, atol=1e-8), (
        "it: A_hat deve essere simmetrica (A_hat[i, j] = A_hat[j, i])\n"
        "en: A_hat must be symmetric (A_hat[i, j] = A_hat[j, i])"
    )
    assert abs(A_hat[1].sum() - (2 * S + 1 / 3)) < 1e-8, (
        f"it: la riga centrale deve sommare 2/sqrt(6) + 1/3 = 1.1498, non {A_hat[1].sum():.4f}: usa 1/sqrt(d_i d_j), non 1/d_i\n"
        f"en: the middle row must sum to 2/sqrt(6) + 1/3 = 1.1498, not {A_hat[1].sum():.4f}: use 1/sqrt(d_i d_j), not 1/d_i"
    )


def test_each_edge_written_once_is_undirected():
    """it: ogni arco è scritto una volta sola ma vale nei due sensi; scriverlo due volte non cambia nulla
    en: each edge is written once but goes both ways; writing it twice changes nothing"""
    once = np.asarray(normalized_adjacency([(0, 1), (1, 2)], 3), dtype=float)
    twice = np.asarray(normalized_adjacency([(0, 1), (1, 0), (1, 2), (2, 1)], 3), dtype=float)
    assert once[1, 0] > 0 and once[2, 1] > 0, (
        "it: A_hat[1, 0] e A_hat[2, 1] devono essere diversi da zero: simmetrizza gli archi\n"
        "en: A_hat[1, 0] and A_hat[2, 1] must be non-zero: symmetrize the edges"
    )
    assert np.allclose(once, twice, atol=1e-8), (
        "it: se un arco compare in entrambe le direzioni il risultato deve essere lo stesso (A[u, v] = 1, non += 1)\n"
        "en: if an edge appears in both directions the result must be the same (A[u, v] = 1, not += 1)"
    )


def test_triangle_and_star():
    """it: nel triangolo ogni d~ vale 3 e A_hat = 1/3 ovunque; nella stella con 3 foglie A_hat[0, 1] = 1/sqrt(8)
    en: in the triangle every d~ is 3 and A_hat = 1/3 everywhere; in the star with 3 leaves A_hat[0, 1] = 1/sqrt(8)"""
    triangle = np.asarray(normalized_adjacency([(0, 1), (1, 2), (0, 2)], 3), dtype=float)
    assert np.allclose(triangle, np.full((3, 3), 1 / 3), atol=1e-8), (
        f"it: nel triangolo ogni elemento deve valere 1/3, ottenuto\n{np.round(triangle, 4)}\n"
        f"en: in the triangle every entry must be 1/3, got\n{np.round(triangle, 4)}"
    )
    star = np.asarray(normalized_adjacency([(0, 1), (0, 2), (0, 3)], 4), dtype=float)
    assert abs(star[0, 1] - 1 / np.sqrt(8)) < 1e-8 and abs(star[0, 0] - 1 / 4) < 1e-8 and abs(star[1, 1] - 1 / 2) < 1e-8, (
        f"it: nella stella attesi A_hat[0, 0] = 1/4, A_hat[0, 1] = 0.3536, A_hat[1, 1] = 1/2; ottenuti {star[0, 0]:.4f}, {star[0, 1]:.4f}, {star[1, 1]:.4f}\n"
        f"en: in the star expected A_hat[0, 0] = 1/4, A_hat[0, 1] = 0.3536, A_hat[1, 1] = 1/2; got {star[0, 0]:.4f}, {star[0, 1]:.4f}, {star[1, 1]:.4f}"
    )


def test_isolated_node():
    """it: un nodo senza archi ha solo il self-loop, quindi A_hat[i, i] = 1 (niente divisioni per zero)
    en: a node with no edges only has its self-loop, so A_hat[i, i] = 1 (no division by zero)"""
    A_hat = np.asarray(normalized_adjacency([(0, 1)], 3), dtype=float)
    assert np.all(np.isfinite(A_hat)) and abs(A_hat[2, 2] - 1.0) < 1e-8 and abs(A_hat[0, 2]) < 1e-8, (
        f"it: il nodo isolato 2 deve avere A_hat[2, 2] = 1 e riga altrimenti nulla, ottenuto {np.round(A_hat[2], 4)}\n"
        f"en: the isolated node 2 must have A_hat[2, 2] = 1 and an otherwise empty row, got {np.round(A_hat[2], 4)}"
    )


def test_gcn_layer_values_and_relu():
    """it: ReLU(A_hat @ H @ W) con H 3x2 e W 2x4 dà una matrice 3x4, con gli zeri della ReLU
    en: ReLU(A_hat @ H @ W) with H 3x2 and W 2x4 gives a 3x4 matrix, with the zeros of the ReLU"""
    H = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
    W = np.array([[1.0, -1.0, 0.5, 0.0], [0.5, 1.0, -2.0, 1.0]])
    expected = np.array(
        [
            [0.704124, 0.0, 0.0, 0.408248],
            [1.187287, 0.0, 0.0, 0.741582],
            [0.954124, 0.408248, 0.0, 0.908248],
        ]
    )
    out = np.asarray(gcn_layer(H, A_HAT_PATH3, W), dtype=float)
    assert out.shape == (3, 4), (
        f"it: la forma attesa è (3, 4), ottenuta {out.shape}\n"
        f"en: expected shape (3, 4), got {out.shape}"
    )
    assert np.all(out >= 0), (
        "it: dopo la ReLU nessun valore può essere negativo\n"
        "en: after the ReLU no value can be negative"
    )
    assert np.allclose(out, expected, atol=1e-5), (
        f"it: atteso\n{expected}\nottenuto\n{np.round(out, 6)}\n"
        f"en: expected\n{expected}\ngot\n{np.round(out, 6)}"
    )


def test_gcn_layer_order_of_the_products():
    """it: con H, W quadrate e non simmetriche A_hat @ H @ W è diversa da H @ A_hat @ W
    en: with square, non-symmetric H and W, A_hat @ H @ W differs from H @ A_hat @ W"""
    H = np.array([[1.0, 2.0, 0.0], [0.0, 1.0, 3.0], [2.0, 0.0, 1.0]])
    W = np.array([[1.0, 0.0, -1.0], [0.0, 2.0, 0.0], [1.0, -1.0, 1.0]])
    expected = np.array([[1.724745, 1.591752, 0.724745], [2.632993, 0.891412, 0.183503], [2.724745, 0.0, 0.724745]])
    out = np.asarray(gcn_layer(H, A_HAT_PATH3, W), dtype=float)
    assert np.allclose(out, expected, atol=1e-5), (
        "it: il grafo agisce sulle RIGHE di H: A_hat @ H @ W, non H @ A_hat @ W\n"
        "en: the graph acts on the ROWS of H: A_hat @ H @ W, not H @ A_hat @ W"
    )


def test_two_layers_reach_two_hops():
    """it: con due strati (W = 1) il segnale del nodo 0 arriva al nodo 2, che dista 2 archi; con uno strato no
    en: with two layers (W = 1) the signal of node 0 reaches node 2, which is 2 edges away; with one layer it does not"""
    A_hat = np.asarray(normalized_adjacency([(0, 1), (1, 2)], 3), dtype=float)
    H0 = np.array([[1.0], [0.0], [0.0]])
    one = np.asarray(gcn_layer(H0, A_hat, np.array([[1.0]])), dtype=float)
    two = np.asarray(gcn_layer(one, A_hat, np.array([[1.0]])), dtype=float)
    assert abs(one[2, 0]) < 1e-12 and one[1, 0] > 0, (
        f"it: dopo uno strato il nodo 2 deve valere 0 e il nodo 1 no, ottenuto {np.round(one.ravel(), 4)}\n"
        f"en: after one layer node 2 must be 0 and node 1 must not, got {np.round(one.ravel(), 4)}"
    )
    assert two[2, 0] > 0, (
        f"it: dopo due strati il nodo 2 deve essere positivo, ottenuto {np.round(two.ravel(), 4)}\n"
        f"en: after two layers node 2 must be positive, got {np.round(two.ravel(), 4)}"
    )
