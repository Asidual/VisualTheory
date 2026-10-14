import numpy as np

_Whh = np.array([[0.5, -0.5], [0.25, 0.75]])
_Wxh = np.array([[1.0], [-1.0]])
_b = np.zeros(2)
_xs = np.array([[1.0], [0.5]])


def test_length():
    """it: restituisce T + 1 stati (lo stato iniziale più uno per passo)
    en: returns T + 1 states (the initial state plus one per step)"""
    states = rnn_forward(_Whh, _Wxh, _b, np.zeros((5, 1)))
    assert len(states) == 6, (
        f"it: con T=5 servono 6 stati, ne ho trovati {len(states)}\n"
        f"en: expected 6 states for T=5, got {len(states)}"
    )


def test_initial_state_is_zero():
    """it: senza h0 lo stato iniziale è tutto zero
    en: without h0 the initial state is all zeros"""
    states = rnn_forward(_Whh, _Wxh, _b, _xs)
    assert np.allclose(states[0], [0.0, 0.0]), (
        f"it: states[0] deve essere (0, 0), invece è {states[0]}\n"
        f"en: states[0] should be (0, 0), got {states[0]}"
    )


def test_pen_and_paper_example():
    """it: i due passi dell'esercizio a carta e penna: h_1 = (0.7616, -0.7616), h_2 = (0.8515, -0.7068)
    en: the two steps of the pen-and-paper exercise: h_1 = (0.7616, -0.7616), h_2 = (0.8515, -0.7068)"""
    states = rnn_forward(_Whh, _Wxh, _b, _xs)
    assert np.allclose(states[1], [0.7616, -0.7616], atol=1e-3), (
        f"it: atteso h_1 = (0.7616, -0.7616), ottenuto {states[1]}\n"
        f"en: expected h_1 = (0.7616, -0.7616), got {states[1]}"
    )
    assert np.allclose(states[2], [0.8515, -0.7068], atol=1e-3), (
        f"it: atteso h_2 = (0.8515, -0.7068), ottenuto {states[2]} (usa lo stato precedente h_1)\n"
        f"en: expected h_2 = (0.8515, -0.7068), got {states[2]} (use the previous state h_1)"
    )


def test_bias_and_several_inputs():
    """it: il bias entra a ogni passo e l'ingresso può avere più componenti (n_x = 3)
    en: the bias enters at every step and the input can have several components (n_x = 3)"""
    rng = np.random.default_rng(3)
    Whh = rng.normal(size=(4, 4)) * 0.5
    Wxh = rng.normal(size=(4, 3))
    b = rng.normal(size=4)
    xs = rng.normal(size=(6, 3))
    h = np.zeros(4)
    expected = [h]
    for x in xs:
        h = np.tanh(Whh @ h + Wxh @ x + b)
        expected.append(h)
    states = rnn_forward(Whh, Wxh, b, xs)
    assert len(states) == 7, (
        f"it: servono 7 stati, ne ho trovati {len(states)}\n"
        f"en: expected 7 states, got {len(states)}"
    )
    for t in range(7):
        assert np.allclose(states[t], expected[t]), (
            f"it: lo stato h_{t} non coincide: atteso {expected[t]}, ottenuto {states[t]}\n"
            f"en: state h_{t} does not match: expected {expected[t]}, got {states[t]}"
        )


def test_custom_initial_state_is_not_modified():
    """it: h0 viene usato come stato iniziale e l'array passato non viene modificato
    en: h0 is used as the initial state and the array passed in is not modified"""
    h0 = np.array([0.3, -0.2])
    before = h0.copy()
    states = rnn_forward(_Whh, _Wxh, _b, _xs, h0=h0)
    assert np.allclose(h0, before), (
        f"it: l'array h0 è stato modificato: era {before}, ora è {h0}\n"
        f"en: the h0 array was modified: it was {before}, now it is {h0}"
    )
    assert np.allclose(states[0], before), (
        f"it: states[0] deve essere h0 = {before}, invece è {states[0]}\n"
        f"en: states[0] should be h0 = {before}, got {states[0]}"
    )
    z1 = _Whh @ before + _Wxh @ _xs[0] + _b
    assert np.allclose(states[1], np.tanh(z1)), (
        f"it: h_1 deve partire da h0: atteso {np.tanh(z1)}, ottenuto {states[1]}\n"
        f"en: h_1 must start from h0: expected {np.tanh(z1)}, got {states[1]}"
    )


def test_states_are_independent_copies():
    """it: gli stati sono array distinti, non lo stesso array modificato sul posto
    en: the states are distinct arrays, not the same array modified in place"""
    states = rnn_forward(_Whh, _Wxh, _b, _xs)
    assert states[1] is not states[2] and states[0] is not states[1], (
        "it: states contiene lo stesso array più volte: aggiungi h.copy(), non h, e non modificare h sul posto\n"
        "en: states holds the same array several times: append h.copy(), not h, and do not modify h in place"
    )
    assert np.allclose(states[0], [0.0, 0.0]) and np.allclose(states[1], [0.7616, -0.7616], atol=1e-3), (
        f"it: gli stati precedenti sono cambiati: h_0 = {states[0]}, h_1 = {states[1]}\n"
        f"en: earlier states changed: h_0 = {states[0]}, h_1 = {states[1]}"
    )


def test_input_is_not_modified():
    """it: la funzione non modifica la sequenza xs
    en: the function does not modify the sequence xs"""
    xs = np.array([[1.0], [0.5], [-2.0]])
    before = xs.copy()
    rnn_forward(_Whh, _Wxh, _b, xs)
    assert np.allclose(xs, before), (
        f"it: xs è stato modificato: era {before.ravel()}, ora è {xs.ravel()}\n"
        f"en: xs was modified: it was {before.ravel()}, now it is {xs.ravel()}"
    )
