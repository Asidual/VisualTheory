import numpy as np


def test_shape():
    """it: la mappa ha dimensione (H - k + 1, W - k + 1)
    en: the map has shape (H - k + 1, W - k + 1)"""
    out = conv2d(np.zeros((16, 16)), np.ones((3, 3)))
    assert np.shape(out) == (14, 14), (
        f"it: con un'immagine 16x16 e un kernel 3x3 attesa forma (14, 14), ottenuta {np.shape(out)}\n"
        f"en: for a 16x16 image and a 3x3 kernel the shape should be (14, 14), got {np.shape(out)}"
    )
    out = conv2d(np.zeros((5, 7)), np.ones((3, 3)))
    assert np.shape(out) == (3, 5), (
        f"it: con un'immagine 5x7 attesa forma (3, 5), ottenuta {np.shape(out)}\n"
        f"en: for a 5x7 image the shape should be (3, 5), got {np.shape(out)}"
    )


def test_lesson_example():
    """it: Sobel x sull'immagine 4x4 della lezione dà [[3, 0], [-1, 5]]
    en: Sobel x on the lesson's 4x4 image gives [[3, 0], [-1, 5]]"""
    X = [[1, 2, 0, 1], [0, 1, 3, 1], [2, 1, 0, 2], [1, 0, 1, 3]]
    K = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]
    out = conv2d(X, K)
    assert np.allclose(out, [[3, 0], [-1, 5]]), (
        f"it: atteso [[3, 0], [-1, 5]], ottenuto {np.asarray(out).tolist()}\n"
        f"en: expected [[3, 0], [-1, 5]], got {np.asarray(out).tolist()}"
    )


def test_identity_kernel():
    """it: il kernel identità restituisce l'immagine senza la cornice di 1 pixel
    en: the identity kernel returns the image without its 1-pixel border"""
    rng = np.random.default_rng(0)
    X = rng.random((6, 6))
    identity = [[0, 0, 0], [0, 1, 0], [0, 0, 0]]
    out = conv2d(X, identity)
    assert np.allclose(out, X[1:-1, 1:-1]), (
        "it: con il kernel identità l'uscita deve essere X[1:-1, 1:-1]\n"
        "en: with the identity kernel the output must be X[1:-1, 1:-1]"
    )


def test_not_flipped():
    """it: il kernel non va ribaltato (cross-correlazione): un solo peso in alto a sinistra copia il pixel in alto a sinistra
    en: the kernel must not be flipped (cross-correlation): a single weight at the top left copies the top-left pixel"""
    X = np.arange(25, dtype=float).reshape(5, 5)
    top_left = [[1, 0, 0], [0, 0, 0], [0, 0, 0]]
    out = conv2d(X, top_left)
    assert np.allclose(out, X[:3, :3]), (
        "it: Y[i, j] deve valere X[i, j] (non X[i+2, j+2]): non ribaltare il kernel\n"
        "en: Y[i, j] must equal X[i, j] (not X[i+2, j+2]): do not flip the kernel"
    )


def test_uniform_region_and_edge_kernel():
    """it: un kernel con pesi che sommano a 0 dà 0 su un'immagine uniforme
    en: a kernel whose weights sum to 0 gives 0 on a uniform image"""
    X = np.full((6, 6), 0.7)
    laplacian = [[0, -1, 0], [-1, 4, -1], [0, -1, 0]]
    out = conv2d(X, laplacian)
    assert np.allclose(out, 0.0), (
        "it: su un'immagine costante un kernel a somma zero deve dare tutti zeri\n"
        "en: a zero-sum kernel must give all zeros on a constant image"
    )


def test_other_kernel_size():
    """it: funziona anche con kernel 2x2 e non cambia l'immagine in ingresso
    en: it also works with 2x2 kernels and does not modify the input image"""
    X = np.array([[1.0, 2.0, 3.0], [4.0, 5.0, 6.0], [7.0, 8.0, 9.0]])
    before = X.copy()
    out = conv2d(X, [[1, 1], [1, 1]])
    assert np.allclose(out, [[12, 16], [24, 28]]), (
        f"it: atteso [[12, 16], [24, 28]], ottenuto {np.asarray(out).tolist()}\n"
        f"en: expected [[12, 16], [24, 28]], got {np.asarray(out).tolist()}"
    )
    assert np.array_equal(X, before), (
        "it: l'immagine di ingresso è stata modificata\n"
        "en: the input image was modified"
    )
