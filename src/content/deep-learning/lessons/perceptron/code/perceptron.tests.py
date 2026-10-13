import numpy as np

X_AND = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
Y_AND = np.array([0, 0, 0, 1])
Y_OR = np.array([0, 1, 1, 1])
Y_XOR = np.array([0, 1, 1, 0])


def test_returns_three_values():
    """it: restituisce (w, b, errori_per_epoca) con w di lunghezza 2
    en: returns (w, b, errors_per_epoch) with w of length 2"""
    w, b, errors = train_perceptron(X_AND, Y_AND)
    assert len(w) == 2, (
        f"it: w deve avere 2 componenti, ne ha {len(w)}\n"
        f"en: w must have 2 components, it has {len(w)}"
    )
    assert len(errors) >= 1, (
        "it: errori_per_epoca deve contenere almeno un'epoca\n"
        "en: errors_per_epoch must contain at least one epoch"
    )


def test_and_weights():
    """it: su AND con eta = 1 si ottiene w = (2, 1) e b = -3 dopo 11 aggiornamenti
    en: on AND with eta = 1 you get w = (2, 1) and b = -3 after 11 updates"""
    w, b, errors = train_perceptron(X_AND, Y_AND, eta=1.0)
    assert np.allclose(w, [2.0, 1.0]) and np.isclose(b, -3.0), (
        f"it: atteso w = (2, 1) e b = -3, ottenuto w = {w} e b = {b}\n"
        f"en: expected w = (2, 1) and b = -3, got w = {w} and b = {b}"
    )
    assert sum(errors) == 11, (
        f"it: gli errori (cioe gli aggiornamenti) totali devono essere 11, sono {sum(errors)}\n"
        f"en: the total errors (i.e. updates) must be 11, it is {sum(errors)}"
    )


def test_stops_when_separable():
    """it: su dati separabili l'ultima epoca ha 0 errori e l'allenamento si ferma prima del limite
    en: on separable data the last epoch has 0 errors and training stops before the limit"""
    for y in (Y_AND, Y_OR):
        w, b, errors = train_perceptron(X_AND, y, eta=1.0, epochs=50)
        assert errors[-1] == 0, (
            f"it: l'ultima epoca dovrebbe avere 0 errori, ne ha {errors[-1]}\n"
            f"en: the last epoch should have 0 errors, it has {errors[-1]}"
        )
        assert len(errors) < 50, (
            f"it: dovrebbe fermarsi prima di 50 epoche, ne ha fatte {len(errors)}\n"
            f"en: it should stop before 50 epochs, it ran {len(errors)}"
        )


def test_xor_never_converges():
    """it: su XOR (non separabile) ogni epoca ha almeno un errore
    en: on XOR (not separable) every epoch has at least one error"""
    w, b, errors = train_perceptron(X_AND, Y_XOR, eta=1.0, epochs=40)
    assert len(errors) == 40, (
        f"it: senza convergenza servono tutte le 40 epoche, ne ha fatte {len(errors)}\n"
        f"en: without convergence all 40 epochs are needed, it ran {len(errors)}"
    )
    assert min(errors) >= 1, (
        "it: su XOR nessuna epoca puo avere 0 errori\n"
        "en: on XOR no epoch can have 0 errors"
    )


def test_eta_only_rescales_from_zero():
    """it: partendo da zero, eta = 0.5 e 0.25 (esatti in binario) danno gli stessi passi con pesi scalati
    en: starting from zero, eta = 0.5 and 0.25 (exact in binary) take the same steps with scaled weights"""
    w1, b1, e1 = train_perceptron(X_AND, Y_AND, eta=1.0)
    for eta in (0.5, 0.25):
        w2, b2, e2 = train_perceptron(X_AND, Y_AND, eta=eta)
        assert e1 == e2, (
            f"it: gli errori per epoca dovrebbero coincidere: {e1} contro {e2}\n"
            f"en: the errors per epoch should match: {e1} versus {e2}"
        )
        assert np.allclose(w2, eta * w1) and np.isclose(b2, eta * b1), (
            f"it: con eta = {eta} attesi w = {eta * w1} e b = {eta * b1}, ottenuti w = {w2} e b = {b2}\n"
            f"en: with eta = {eta} expected w = {eta * w1} and b = {eta * b1}, got w = {w2} and b = {b2}"
        )
