import numpy as np

HAND_LAYERS = [(np.array([[2.0, -2.0], [-2.0, 2.0]]), np.array([-1.2, -1.2]))]
HAND_W, HAND_C = np.array([1.0, 1.0]), 1.0
CENTERS = np.array([[0.6, -0.6], [-0.6, 0.6], [0.6, 0.6], [-0.6, -0.6]])
DEEP_LAYERS = [
    (np.array([[1.0, 0.5], [-0.5, 1.0]]), np.array([0.0, 0.1])),
    (np.array([[0.8, -0.3], [0.2, 0.9]]), np.array([-0.1, 0.0])),
]


def test_affine_values():
    """it: affine manda (1,0),(0,1),(1,1) in (3,0),(1,0),(3,1) con W = [[2,0],[1,1]] e b = (1,-1)
    en: affine sends (1,0),(0,1),(1,1) to (3,0),(1,0),(3,1) with W = [[2,0],[1,1]] and b = (1,-1)"""
    P = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
    out = affine(P, np.array([[2.0, 0.0], [1.0, 1.0]]), np.array([1.0, -1.0]))
    assert np.allclose(out, [[3.0, 0.0], [1.0, 0.0], [3.0, 1.0]]), (
        f"it: atteso [[3,0],[1,0],[3,1]], ottenuto {out}\n"
        f"en: expected [[3,0],[1,0],[3,1]], got {out}"
    )


def test_affine_keeps_midpoints():
    """it: una trasformazione affine conserva i punti medi
    en: an affine transformation preserves midpoints"""
    W, b = np.array([[1.5, -0.7], [0.3, 2.0]]), np.array([0.4, -1.0])
    p, q = np.array([[0.2, 1.0]]), np.array([[-1.2, 0.5]])
    middle = affine((p + q) / 2, W, b)
    mean_of_images = (affine(p, W, b) + affine(q, W, b)) / 2
    assert np.allclose(middle, mean_of_images), (
        f"it: l'immagine del punto medio {middle} non e il punto medio delle immagini {mean_of_images}\n"
        f"en: the image of the midpoint {middle} is not the midpoint of the images {mean_of_images}"
    )


def test_number_and_shape_of_stages():
    """it: con H strati ci sono 2H + 1 stadi, tutti di forma (N, 2)
    en: with H layers there are 2H + 1 stages, all of shape (N, 2)"""
    stages = warp_stages(CENTERS, DEEP_LAYERS)
    assert len(stages) == 5, (
        f"it: con 2 strati servono 5 stadi, ne ho trovati {len(stages)}\n"
        f"en: with 2 layers there must be 5 stages, I found {len(stages)}"
    )
    for k, s in enumerate(stages):
        assert np.shape(s) == (4, 2), (
            f"it: lo stadio {k} deve avere forma (4, 2), ha {np.shape(s)}\n"
            f"en: stage {k} must have shape (4, 2), it has {np.shape(s)}"
        )


def test_stages_alternate_linear_and_tanh():
    """it: lo stadio 1 e lineare, il 2 e la sua tanh, il 3 riparte dal 2
    en: stage 1 is linear, stage 2 is its tanh, stage 3 starts from stage 2"""
    stages = warp_stages(CENTERS, DEEP_LAYERS)
    W1, b1 = DEEP_LAYERS[0]
    W2, b2 = DEEP_LAYERS[1]
    assert np.allclose(stages[1], CENTERS @ W1.T + b1), (
        "it: lo stadio 1 deve essere W x + b applicato ai punti\n"
        "en: stage 1 must be W x + b applied to the points"
    )
    assert np.allclose(stages[2], np.tanh(stages[1])), (
        "it: lo stadio 2 deve essere la tanh dello stadio 1\n"
        "en: stage 2 must be the tanh of stage 1"
    )
    assert np.allclose(stages[3], stages[2] @ W2.T + b2), (
        "it: lo stadio 3 deve partire dallo stadio 2\n"
        "en: stage 3 must start from stage 2"
    )


def test_hand_built_xor_separates_the_classes():
    """it: la rete della lezione dà logit positivi per le classi 1 e negativi per le classi 0
    en: the lesson's network gives positive logits for class 1 and negative for class 0"""
    z = logit(CENTERS, HAND_LAYERS, HAND_W, HAND_C)
    assert np.all(z[:2] > 0) and np.all(z[2:] < 0), (
        f"it: attesi logit [+,+,-,-], ottenuti {np.round(z, 3)}\n"
        f"en: expected logits [+,+,-,-], got {np.round(z, 3)}"
    )
    assert np.allclose(z, [0.8352, 0.8352, -0.6674, -0.6674], atol=1e-3), (
        f"it: attesi (0.835, 0.835, -0.667, -0.667), ottenuti {np.round(z, 3)}\n"
        f"en: expected (0.835, 0.835, -0.667, -0.667), got {np.round(z, 3)}"
    )


def test_tanh_stage_is_inside_the_square():
    """it: dopo la tanh tutti i punti stanno in (-1, 1)^2, anche se partono lontani
    en: after the tanh every point lies in (-1, 1)^2, even if it starts far away"""
    far = np.array([[10.0, -8.0], [3.0, 25.0]])
    h = warp_stages(far, HAND_LAYERS)[-1]
    assert np.all(np.abs(h) <= 1.0), (
        f"it: dopo la tanh i valori devono stare in [-1, 1], ottenuti {h}\n"
        f"en: after the tanh the values must lie in [-1, 1], got {h}"
    )


def test_without_activation_the_stages_stay_affine():
    """it: con activation = identità lo stadio finale è una sola trasformazione affine dell'ingresso
    en: with activation = identity the final stage is a single affine map of the input"""
    identity = lambda z: z
    p = np.array([[0.3, -0.4]])
    q = np.array([[-1.1, 0.9]])
    f = lambda x: warp_stages(x, DEEP_LAYERS, activation=identity)[-1]
    assert np.allclose(f((p + q) / 2), (f(p) + f(q)) / 2), (
        "it: senza non linearità il punto medio deve restare il punto medio\n"
        "en: without non-linearity the midpoint must stay the midpoint"
    )
    g = lambda x: warp_stages(x, DEEP_LAYERS)[-1]
    assert not np.allclose(g((p + q) / 2), (g(p) + g(q)) / 2), (
        "it: con la tanh il punto medio NON si conserva (prova a usare davvero la tanh)\n"
        "en: with the tanh the midpoint is NOT preserved (make sure you really apply the tanh)"
    )
