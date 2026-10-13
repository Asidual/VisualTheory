import numpy as np


def _noisy_data(n=15, noise=0.3, seed=0):
    rng = np.random.default_rng(seed)
    x_train = np.linspace(-1, 1, n)
    y_train = np.sin(2.6 * x_train + 0.6) + rng.normal(0, noise, n)
    x_val = rng.uniform(-1, 1, 100)
    y_val = np.sin(2.6 * x_val + 0.6) + rng.normal(0, noise, 100)
    return x_train, y_train, x_val, y_val


def test_recovers_polynomial():
    """it: su dati senza rumore di 1 + 2x - 3x^2 il grado 2 ritrova i coefficienti [1, 2, -3]
    en: on noiseless data from 1 + 2x - 3x^2, degree 2 recovers the coefficients [1, 2, -3]"""
    x = np.linspace(-1, 1, 9)
    y = 1 + 2 * x - 3 * x**2
    coeffs = np.asarray(fit_poly(x, y, 2))
    assert coeffs.shape == (3,), (
        f"it: servono degree + 1 = 3 coefficienti, ne ho trovati {coeffs.shape}\n"
        f"en: expected degree + 1 = 3 coefficients, got shape {coeffs.shape}"
    )
    assert np.allclose(coeffs, [1, 2, -3], atol=1e-8), (
        f"it: attesi [1, 2, -3] (dal termine noto in su), ottenuti {coeffs}\n"
        f"en: expected [1, 2, -3] (constant term first), got {coeffs}"
    )


def test_matches_a_line():
    """it: il grado 1 sui punti (0,1), (1,2), (2,2) dà la retta 7/6 + x/2 dell'esempio della lezione
    en: degree 1 on the points (0,1), (1,2), (2,2) gives the line 7/6 + x/2 from the lesson example"""
    coeffs = fit_poly(np.array([0.0, 1.0, 2.0]), np.array([1.0, 2.0, 2.0]), 1)
    assert np.allclose(coeffs, [7 / 6, 1 / 2]), (
        f"it: attesi [7/6, 1/2] = [1.1667, 0.5], ottenuti {coeffs}\n"
        f"en: expected [7/6, 1/2] = [1.1667, 0.5], got {coeffs}"
    )


def test_interpolation_with_n_parameters():
    """it: con 6 punti distinti e grado 5 il polinomio passa per tutti i punti (errore di addestramento zero)
    en: with 6 distinct points and degree 5 the polynomial passes through every point (zero training error)"""
    x = np.array([-1.0, -0.6, -0.1, 0.3, 0.7, 1.0])
    y = np.array([0.5, -0.4, 0.9, 0.2, -0.7, 0.4])
    error = mse(predict(fit_poly(x, y, 5), x), y)
    assert error < 1e-12, (
        f"it: con 6 parametri per 6 punti l'errore deve essere ~0, invece è {error:.3g}\n"
        f"en: with 6 parameters for 6 points the error must be ~0, got {error:.3g}"
    )


def test_training_error_never_increases():
    """it: l'errore di addestramento non cresce mai quando il grado aumenta (modelli annidati)
    en: the training error never increases when the degree grows (nested models)"""
    x_train, y_train, x_val, y_val = _noisy_data()
    _, train_errors, _ = select_degree(x_train, y_train, x_val, y_val, 10)
    for k in range(1, len(train_errors)):
        assert train_errors[k] <= train_errors[k - 1] + 1e-9, (
            f"it: l'errore di addestramento sale dal grado {k} ({train_errors[k - 1]:.4f}) al grado {k + 1} ({train_errors[k]:.4f})\n"
            f"en: the training error rises from degree {k} ({train_errors[k - 1]:.4f}) to degree {k + 1} ({train_errors[k]:.4f})"
        )


def test_select_degree_returns_the_best():
    """it: select_degree restituisce liste lunghe max_degree e il grado con la validazione minima
    en: select_degree returns lists of length max_degree and the degree with the lowest validation error"""
    x_train, y_train, x_val, y_val = _noisy_data()
    best, train_errors, val_errors = select_degree(x_train, y_train, x_val, y_val, 12)
    assert len(train_errors) == 12 and len(val_errors) == 12, (
        f"it: servono 12 errori per lista, ne ho trovati {len(train_errors)} e {len(val_errors)}\n"
        f"en: expected 12 errors per list, got {len(train_errors)} and {len(val_errors)}"
    )
    expected = int(np.argmin(val_errors)) + 1
    assert best == expected, (
        f"it: il grado migliore dovrebbe essere {expected}, ottenuto {best} (gli elenchi partono dal grado 1)\n"
        f"en: the best degree should be {expected}, got {best} (the lists start at degree 1)"
    )


def test_overfitting_is_visible():
    """it: con 15 punti rumorosi il grado 12 va meglio del grado 1 in addestramento ma molto peggio del grado migliore in validazione
    en: with 15 noisy points degree 12 beats degree 1 in training but is much worse than the best degree on validation"""
    x_train, y_train, x_val, y_val = _noisy_data()
    best, train_errors, val_errors = select_degree(x_train, y_train, x_val, y_val, 12)
    assert train_errors[11] < train_errors[0], (
        f"it: l'errore di addestramento a grado 12 ({train_errors[11]:.3f}) deve essere minore di quello a grado 1 ({train_errors[0]:.3f})\n"
        f"en: the training error at degree 12 ({train_errors[11]:.3f}) must be lower than at degree 1 ({train_errors[0]:.3f})"
    )
    assert val_errors[11] > 1.5 * val_errors[best - 1], (
        f"it: a grado 12 la validazione ({val_errors[11]:.3f}) dovrebbe essere molto peggiore del minimo ({val_errors[best - 1]:.3f})\n"
        f"en: at degree 12 the validation error ({val_errors[11]:.3f}) should be much worse than the minimum ({val_errors[best - 1]:.3f})"
    )
