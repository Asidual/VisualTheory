import numpy as np

W3 = np.array([[1.0, 0.0, 0.6], [0.0, 1.0, 0.8]])
X = np.array([1.0, 0.5])
W_ENC = np.array([[1.0, 0.0], [0.0, 1.0], [0.6, 0.8]])
B_ENC = np.array([-0.2, -0.2, -0.5])


def pentagon():
    angles = 2 * np.pi * np.arange(5) / 5
    return np.vstack([np.cos(angles), np.sin(angles)])


def test_toy_pentagon_one_hot():
    """it: nel pentagono, la feature 1 da sola con b = 0 dà (1, 0.309, 0, 0, 0.309): i valori negativi sono azzerati dalla ReLU
    en: in the pentagon, feature 1 alone with b = 0 gives (1, 0.309, 0, 0, 0.309): the negative values are zeroed by the ReLU"""
    out = np.asarray(toy_reconstruct(pentagon(), np.zeros(5), np.array([1.0, 0, 0, 0, 0])), dtype=float)
    assert out.shape == (5,), (
        f"it: l'uscita deve avere 5 componenti, una per feature; forma trovata {out.shape}\n"
        f"en: the output must have 5 components, one per feature; found shape {out.shape}"
    )
    assert np.all(out >= 0), (
        f"it: l'uscita ha valori negativi {np.round(out, 3)}: manca la ReLU\n"
        f"en: the output has negative values {np.round(out, 3)}: the ReLU is missing"
    )
    c = np.cos(2 * np.pi / 5)
    assert np.allclose(out, [1.0, c, 0.0, 0.0, c], atol=1e-6), (
        f"it: atteso (1, 0.309, 0, 0, 0.309), ottenuto {np.round(out, 3)}\n"
        f"en: expected (1, 0.309, 0, 0, 0.309), got {np.round(out, 3)}"
    )


def test_toy_bias_filters_ghosts():
    """it: con b = -0.31 su ogni uscita i fantasmi spariscono e la feature accesa scende a 0.69
    en: with b = -0.31 on every output the ghosts vanish and the active feature drops to 0.69"""
    out = np.asarray(toy_reconstruct(pentagon(), np.full(5, -0.31), np.array([1.0, 0, 0, 0, 0])), dtype=float)
    assert np.allclose(out, [0.69, 0, 0, 0, 0], atol=1e-6), (
        f"it: atteso (0.69, 0, 0, 0, 0), ottenuto {np.round(out, 3)}\n"
        f"en: expected (0.69, 0, 0, 0, 0), got {np.round(out, 3)}"
    )


def test_toy_hand_example():
    """it: l'esempio svolto della lezione, W 2x3 e b = (-0.5, -0.5, 0): x' = (0.1, 0.3, 1)
    en: the worked example of the lesson, 2x3 W and b = (-0.5, -0.5, 0): x' = (0.1, 0.3, 1)"""
    out = np.asarray(toy_reconstruct(W3, np.array([-0.5, -0.5, 0.0]), np.array([0.0, 0.0, 1.0])), dtype=float)
    assert np.allclose(out, [0.1, 0.3, 1.0], atol=1e-6), (
        f"it: atteso (0.1, 0.3, 1), ottenuto {np.round(out, 3)}\n"
        f"en: expected (0.1, 0.3, 1), got {np.round(out, 3)}"
    )


def test_toy_transposes_in_the_right_order():
    """it: W^T (W x), non W (W^T x): con W = [[1, 2], [0, 1]] e x = (1, 0) il risultato giusto è (1, 2), non (5, 2)
    en: W^T (W x), not W (W^T x): with W = [[1, 2], [0, 1]] and x = (1, 0) the right result is (1, 2), not (5, 2)"""
    W = np.array([[1.0, 2.0], [0.0, 1.0]])
    out = np.asarray(toy_reconstruct(W, np.zeros(2), np.array([1.0, 0.0])), dtype=float)
    assert np.allclose(out, [1.0, 2.0], atol=1e-6), (
        f"it: atteso (1, 2), ottenuto {np.round(out, 3)}: hai scambiato W e W^T?\n"
        f"en: expected (1, 2), got {np.round(out, 3)}: did you swap W and W^T?"
    )


def test_toy_bias_before_the_relu():
    """it: il bias si somma prima della ReLU: con x = 0 e b = (-0.2, 0.3) l'uscita è (0, 0.3)
    en: the bias is added before the ReLU: with x = 0 and b = (-0.2, 0.3) the output is (0, 0.3)"""
    W = np.array([[1.0, 0.5], [0.0, 1.0]])
    out = np.asarray(toy_reconstruct(W, np.array([-0.2, 0.3]), np.zeros(2)), dtype=float)
    assert np.allclose(out, [0.0, 0.3], atol=1e-6), (
        f"it: atteso (0, 0.3), ottenuto {np.round(out, 3)}\n"
        f"en: expected (0, 0.3), got {np.round(out, 3)}"
    )


def test_sae_worked_example():
    """it: l'esempio della lezione: f = (0.8, 0.3, 0.5), x_hat = (1.1, 0.7), errore 0.025, penalità 0.16, loss 0.185
    en: the lesson's example: f = (0.8, 0.3, 0.5), x_hat = (1.1, 0.7), error 0.025, penalty 0.16, loss 0.185"""
    value = sae_loss(X, W_ENC, B_ENC, W3, np.zeros(2), 0.1)
    assert abs(value - 0.185) < 1e-9, (
        f"it: atteso 0.185, ottenuto {value}\n"
        f"en: expected 0.185, got {value}"
    )


def test_sae_error_is_a_mean_over_components():
    """it: con lam = 0 la loss è la media dei quadrati sulle 2 componenti, 0.025, non la somma 0.05
    en: with lam = 0 the loss is the mean of the squares over the 2 components, 0.025, not the sum 0.05"""
    value = sae_loss(X, W_ENC, B_ENC, W3, np.zeros(2), 0.0)
    assert abs(value - 0.025) < 1e-9, (
        f"it: atteso 0.025 (media), ottenuto {value}\n"
        f"en: expected 0.025 (mean), got {value}"
    )


def test_sae_penalty_is_the_sum_of_the_latents_not_of_the_decoder():
    """it: aumentando lam da 0 a 1 la loss cresce di sum(f) = 1.6; non di 3.4 (L1 del decoder) né di 0.533 (media dei latenti)
    en: raising lam from 0 to 1 raises the loss by sum(f) = 1.6; not by 3.4 (L1 of the decoder) nor by 0.533 (mean of the latents)"""
    gap = sae_loss(X, W_ENC, B_ENC, W3, np.zeros(2), 1.0) - sae_loss(X, W_ENC, B_ENC, W3, np.zeros(2), 0.0)
    assert abs(gap - 1.6) < 1e-9, (
        f"it: la penalità per lam = 1 doveva valere 1.6 (somma dei latenti), vale {gap}\n"
        f"en: the penalty for lam = 1 should be 1.6 (sum of the latents), it is {gap}"
    )


def test_sae_relu_on_the_latents():
    """it: con b_enc = (-0.2, -0.7, -0.5) un latente è negativo e la ReLU lo azzera: f = (0.8, 0, 0.5), loss 0.14
    en: with b_enc = (-0.2, -0.7, -0.5) one latent is negative and the ReLU zeroes it: f = (0.8, 0, 0.5), loss 0.14"""
    value = sae_loss(X, W_ENC, np.array([-0.2, -0.7, -0.5]), W3, np.zeros(2), 0.1)
    assert abs(value - 0.14) < 1e-9, (
        f"it: atteso 0.14, ottenuto {value}: manca la ReLU?\n"
        f"en: expected 0.14, got {value}: is the ReLU missing?"
    )


def test_sae_decoder_bias():
    """it: con b_dec = (0.1, 0.1) la ricostruzione è (1.2, 0.8): errore 0.065, loss 0.225
    en: with b_dec = (0.1, 0.1) the reconstruction is (1.2, 0.8): error 0.065, loss 0.225"""
    value = sae_loss(X, W_ENC, B_ENC, W3, np.array([0.1, 0.1]), 0.1)
    assert abs(value - 0.225) < 1e-9, (
        f"it: atteso 0.225, ottenuto {value}: hai sommato b_dec?\n"
        f"en: expected 0.225, got {value}: did you add b_dec?"
    )


def test_sae_matrix_shapes_and_order():
    """it: W_enc ha forma (k, d) e W_dec (d, k): con matrici quadrate non simmetriche la loss giusta è 20.4
    en: W_enc has shape (k, d) and W_dec (d, k): with square non-symmetric matrices the right loss is 20.4"""
    x = np.array([1.0, 1.0])
    W_enc = np.array([[1.0, 0.0], [2.0, 1.0]])
    W_dec = np.array([[1.0, 2.0], [0.0, 1.0]])
    value = sae_loss(x, W_enc, np.zeros(2), W_dec, np.zeros(2), 0.1)
    assert abs(value - 20.4) < 1e-9, (
        f"it: atteso 20.4, ottenuto {value}: controlla l'ordine delle trasposte\n"
        f"en: expected 20.4, got {value}: check the order of the transposes"
    )
    assert isinstance(value, float), (
        f"it: restituisci un float, non {type(value).__name__}\n"
        f"en: return a float, not {type(value).__name__}"
    )
