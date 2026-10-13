import numpy as np

XOR_W = [np.array([[1.0, 1.0], [1.0, 1.0]]), np.array([[1.0, -2.0]])]
XOR_B = [np.array([0.0, -1.0]), np.array([0.0])]
CLF_W = [
    np.array([[1.0, -0.5, 0.0], [0.0, -0.5, 1.0], [-0.5, 1.0, -0.5], [1.0, 0.0, 1.0]]),
    np.array([[2.0, -1.0, -0.5, 0.5], [-1.0, 2.0, -0.5, 0.5]]),
]
CLF_B = [np.array([0.0, 0.0, -0.2, -1.0]), np.array([0.0, 0.0])]


def test_count_params():
    """it: 9 parametri per 2-2-1, 26 per 3-4-2, 101770 per 784-128-10
    en: 9 parameters for 2-2-1, 26 for 3-4-2, 101770 for 784-128-10"""
    for sizes, expected in (([2, 2, 1], 9), ([3, 4, 2], 26), ([784, 128, 10], 101770)):
        got = count_params(sizes)
        assert got == expected, (
            f"it: count_params({sizes}) deve dare {expected}, ottenuto {got}\n"
            f"en: count_params({sizes}) must give {expected}, got {got}"
        )


def test_output_shape():
    """it: per B esempi l'uscita ha forma (B, n_L)
    en: for B examples the output has shape (B, n_L)"""
    X = np.random.default_rng(0).normal(size=(5, 3))
    out = mlp_forward(X, CLF_W, CLF_B)
    assert out.shape == (5, 2), (
        f"it: la forma attesa e (5, 2), ottenuta {out.shape}\n"
        f"en: the expected shape is (5, 2), got {out.shape}"
    )


def test_xor():
    """it: la rete della lezione calcola XOR sui quattro angoli
    en: the lesson's network computes XOR on the four corners"""
    X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
    out = mlp_forward(X, XOR_W, XOR_B).ravel()
    assert np.allclose(out, [0.0, 1.0, 1.0, 0.0]), (
        f"it: atteso [0, 1, 1, 0], ottenuto {out}\n"
        f"en: expected [0, 1, 1, 0], got {out}"
    )


def test_relu_in_hidden_layers():
    """it: la ReLU azzera le preattivazioni negative degli strati nascosti
    en: the ReLU zeroes the negative pre-activations of the hidden layers"""
    X = np.array([[1.0, 0.0, 0.0]])
    out = mlp_forward(X, CLF_W, CLF_B)
    # hidden activations are (1, 0, 0, 0) -> output z = (2, -1)
    assert np.allclose(out, [[2.0, -1.0]]), (
        f"it: per x = (1, 0, 0) l'uscita lineare deve essere (2, -1), ottenuta {out}\n"
        f"en: for x = (1, 0, 0) the linear output must be (2, -1), got {out}"
    )


def test_softmax_output():
    """it: con softmax_output=True ogni riga somma 1 e vale (0.953, 0.047) per x = (1, 0, 0)
    en: with softmax_output=True every row sums to 1 and equals (0.953, 0.047) for x = (1, 0, 0)"""
    X = np.array([[1.0, 0.0, 0.0], [0.0, 0.0, 1.0]])
    out = mlp_forward(X, CLF_W, CLF_B, softmax_output=True)
    assert np.allclose(out.sum(axis=1), 1.0), (
        f"it: ogni riga deve sommare a 1, le somme sono {out.sum(axis=1)}\n"
        f"en: every row must sum to 1, the sums are {out.sum(axis=1)}"
    )
    assert np.allclose(out[0], [0.95257, 0.04743], atol=1e-4), (
        f"it: atteso (0.953, 0.047), ottenuto {out[0]}\n"
        f"en: expected (0.953, 0.047), got {out[0]}"
    )


def test_batch_equals_single_examples():
    """it: elaborare il batch dà gli stessi numeri che elaborare gli esempi uno a uno
    en: processing the batch gives the same numbers as processing the examples one by one"""
    X = np.random.default_rng(1).normal(size=(6, 3))
    batch = mlp_forward(X, CLF_W, CLF_B, softmax_output=True)
    for i in range(len(X)):
        single = mlp_forward(X[i : i + 1], CLF_W, CLF_B, softmax_output=True)
        assert np.allclose(batch[i], single[0]), (
            f"it: la riga {i} del batch {batch[i]} non coincide con l'esempio da solo {single[0]}\n"
            f"en: batch row {i} {batch[i]} does not match the example on its own {single[0]}"
        )
