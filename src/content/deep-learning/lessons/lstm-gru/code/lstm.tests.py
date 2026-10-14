import numpy as np

# Pesi di prova con m = 2 unita e d = 2 ingressi (8 righe, 4 colonne) / Test weights with m = 2 units and d = 2 inputs (8 rows, 4 columns)
W_MIX = np.array([
    [0.28, 0.66, 0.26, -1.04], [0.72, 0.36, -0.43, 0.46],
    [0.29, 0.24, 0.02, 0.44], [-0.59, -0.13, -0.39, 0.48],
    [0.03, -0.23, -0.63, -0.21], [0.01, -0.22, 1.04, 0.81],
    [-2.17, -1.51, -0.14, -0.34], [0.17, 0.17, 1.69, -0.89],
])
B_MIX = np.array([-0.11, 0.61, 0.19, 0.2, -0.15, -0.49, 0.05, 0.03])


def gates(f, i, o, c_tilde):
    """Biases (m = 2, d = 1, weights = 0) that set the four quantities to given pre-activations."""
    return np.array(list(f) + list(i) + list(o) + list(c_tilde), dtype=float)


def zero_w(m=2, d=1):
    return np.zeros((4 * m, m + d))


def test_returns_two_arrays_of_the_right_shape():
    """it: restituisce (h, c), due array di m componenti
    en: returns (h, c), two arrays of m components"""
    out = lstm_step(np.array([0.5, -1.0]), np.array([0.3, -0.4]), np.array([0.8, -0.2]), W_MIX, B_MIX)
    assert isinstance(out, tuple) and len(out) == 2, (
        "it: la funzione deve restituire la coppia (h, c)\n"
        "en: the function must return the pair (h, c)"
    )
    h, c = out
    assert np.shape(h) == (2,) and np.shape(c) == (2,), (
        f"it: h e c devono avere 2 componenti, ho trovato {np.shape(h)} e {np.shape(c)}\n"
        f"en: h and c must have 2 components, got {np.shape(h)} and {np.shape(c)}"
    )


def test_lesson_example():
    """it: l'esempio svolto a mano (m = d = 1): c = 1.2966 e h = 0.5847
    en: the hand-worked example (m = d = 1): c = 1.2966 and h = 0.5847"""
    W = np.array([[1.0, 2.0], [0.5, 1.0], [0.5, 0.5], [1.0, 1.0]])
    b = np.array([-0.5, 0.0, 0.0, -0.5])
    h, c = lstm_step(np.array([1.0]), np.array([0.5]), np.array([0.8]), W, b)
    assert np.allclose(c, [1.2966], atol=1e-4), (
        f"it: atteso c = 1.2966 (0.8808 * 0.8 + 0.7773 * 0.7616), ottenuto {c}\n"
        f"en: expected c = 1.2966 (0.8808 * 0.8 + 0.7773 * 0.7616), got {c}"
    )
    assert np.allclose(h, [0.5847], atol=1e-4), (
        f"it: atteso h = 0.5847 (0.6792 * tanh(1.2966)), ottenuto {h}\n"
        f"en: expected h = 0.5847 (0.6792 * tanh(1.2966)), got {h}"
    )


def test_forget_gate_scales_the_old_memory():
    """it: con la porta d'ingresso chiusa, c = f * c_prev (f = 0.5 e 0.8808)
    en: with the input gate closed, c = f * c_prev (f = 0.5 and 0.8808)"""
    b = gates(f=[0.0, 2.0], i=[-30.0, -30.0], o=[30.0, 30.0], c_tilde=[0.0, 0.0])
    h, c = lstm_step(np.array([0.0]), np.array([0.0, 0.0]), np.array([2.0, -1.0]), zero_w(), b)
    assert np.allclose(c, [1.0, -0.8808], atol=1e-3), (
        f"it: atteso c = [1.0, -0.8808] (la porta di oblio moltiplica c_prev), ottenuto {c}\n"
        f"en: expected c = [1.0, -0.8808] (the forget gate multiplies c_prev), got {c}"
    )


def test_input_gate_writes_the_candidate():
    """it: con l'oblio chiuso e l'ingresso aperto, c = tanh(candidato) e h = tanh(c)
    en: with the forget gate closed and the input gate open, c = tanh(candidate) and h = tanh(c)"""
    b = gates(f=[-30.0, -30.0], i=[30.0, 30.0], o=[30.0, 30.0], c_tilde=[1.0, -1.0])
    h, c = lstm_step(np.array([0.0]), np.array([0.0, 0.0]), np.array([5.0, 5.0]), zero_w(), b)
    assert np.allclose(c, [0.7616, -0.7616], atol=1e-3), (
        f"it: atteso c = [0.7616, -0.7616] = tanh(+-1), ottenuto {c}\n"
        f"en: expected c = [0.7616, -0.7616] = tanh(+-1), got {c}"
    )
    assert np.allclose(h, np.tanh(c), atol=1e-3), (
        f"it: con la porta d'uscita aperta h = tanh(c), ottenuto {h}\n"
        f"en: with the output gate open h = tanh(c), got {h}"
    )


def test_output_gate_hides_the_memory():
    """it: con l'uscita chiusa la memoria resta in c ma h e' quasi zero
    en: with the output gate closed the memory stays in c but h is almost zero"""
    b = gates(f=[30.0, 30.0], i=[-30.0, -30.0], o=[-30.0, -30.0], c_tilde=[0.0, 0.0])
    h, c = lstm_step(np.array([0.0]), np.array([0.0, 0.0]), np.array([0.9, -0.9]), zero_w(), b)
    assert np.allclose(c, [0.9, -0.9], atol=1e-3), (
        f"it: la memoria deve restare in c = [0.9, -0.9], ottenuto {c}\n"
        f"en: the memory must stay in c = [0.9, -0.9], got {c}"
    )
    assert np.allclose(h, [0.0, 0.0], atol=1e-3), (
        f"it: la porta d'uscita e' chiusa, quindi h deve essere ~0, ottenuto {h}\n"
        f"en: the output gate is closed, so h must be ~0, got {h}"
    )


def test_two_units_with_mixed_weights():
    """it: due unita e pesi qualsiasi: controlla l'ordine e le fette f, i, o, candidato
    en: two units and arbitrary weights: checks the order and the slices f, i, o, candidate"""
    h, c = lstm_step(np.array([0.5, -1.0]), np.array([0.3, -0.4]), np.array([0.8, -0.2]), W_MIX, B_MIX)
    assert np.allclose(c, [0.682166, 0.23314], atol=1e-4), (
        f"it: atteso c = [0.682166, 0.23314], ottenuto {c}: controlla l'ordine delle righe (f, i, o, candidato)\n"
        f"en: expected c = [0.682166, 0.23314], got {c}: check the order of the rows (f, i, o, candidate)"
    )
    assert np.allclose(h, [0.27368, 0.076546], atol=1e-4), (
        f"it: atteso h = [0.27368, 0.076546], ottenuto {h}\n"
        f"en: expected h = [0.27368, 0.076546], got {h}"
    )


def test_three_steps_in_a_row():
    """it: tre passi di fila, riusando h e c; h e c sono array distinti
    en: three steps in a row, feeding h and c back; h and c are distinct arrays"""
    h = np.zeros(2)
    c = np.zeros(2)
    for x in ([0.5, -1.0], [1.0, 0.0], [-0.5, 0.5]):
        h, c = lstm_step(np.array(x), h, c, W_MIX, B_MIX)
    assert np.allclose(c, [-0.325346, -0.072175], atol=1e-4), (
        f"it: dopo tre passi atteso c = [-0.325346, -0.072175], ottenuto {c}\n"
        f"en: after three steps expected c = [-0.325346, -0.072175], got {c}"
    )
    assert np.allclose(h, [-0.155534, -0.024203], atol=1e-4), (
        f"it: dopo tre passi atteso h = [-0.155534, -0.024203], ottenuto {h}\n"
        f"en: after three steps expected h = [-0.155534, -0.024203], got {h}"
    )
    assert h is not c, (
        "it: h e c devono essere due array diversi\n"
        "en: h and c must be two different arrays"
    )


def test_inputs_are_not_modified():
    """it: la funzione non modifica gli array che riceve (niente aggiornamenti sul posto)
    en: the function does not modify the arrays it receives (no in-place updates)"""
    x = np.array([0.5, -1.0])
    h_prev = np.array([0.3, -0.4])
    c_prev = np.array([0.8, -0.2])
    W = W_MIX.copy()
    b = B_MIX.copy()
    lstm_step(x, h_prev, c_prev, W, b)
    assert np.allclose(c_prev, [0.8, -0.2]), (
        f"it: c_prev e' cambiato in {c_prev}: calcola c in un array nuovo (niente c_prev *= ...)\n"
        f"en: c_prev changed to {c_prev}: build c as a new array (no c_prev *= ...)"
    )
    assert np.allclose(h_prev, [0.3, -0.4]) and np.allclose(x, [0.5, -1.0]), (
        "it: h_prev e x non devono cambiare\n"
        "en: h_prev and x must not change"
    )
    assert np.allclose(W, W_MIX) and np.allclose(b, B_MIX), (
        "it: W e b non devono cambiare\n"
        "en: W and b must not change"
    )
