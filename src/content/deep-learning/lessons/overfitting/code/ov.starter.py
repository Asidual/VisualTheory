import numpy as np


def fit_poly(x, y, degree):
    """it: coefficienti [c_0, ..., c_degree] del polinomio ai minimi quadrati (potenze crescenti di x).
    en: coefficients [c_0, ..., c_degree] of the least-squares polynomial (ascending powers of x).
    """
    # TODO: build the Vandermonde matrix X (np.vander with increasing=True) and solve the least-squares problem
    # TODO: costruisci la matrice di Vandermonde X (np.vander con increasing=True) e risolvi i minimi quadrati
    return np.zeros(degree + 1)


def predict(coeffs, x):
    """it: valore del polinomio nei punti x. en: value of the polynomial at the points x."""
    return np.vander(x, len(coeffs), increasing=True) @ coeffs


def mse(prediction, target):
    """it: errore quadratico medio. en: mean squared error."""
    return float(np.mean((prediction - target) ** 2))


def select_degree(x_train, y_train, x_val, y_val, max_degree):
    """it: adatta i gradi 1..max_degree sul training set e li confronta sulla validazione.
    en: fits degrees 1..max_degree on the training set and compares them on the validation set.

    Restituisce / Returns: (best_degree, train_errors, val_errors)
    train_errors e val_errors: liste di max_degree numeri, l'elemento k e' il grado k + 1
    train_errors and val_errors: lists of max_degree numbers, item k is degree k + 1
    """
    train_errors = []
    val_errors = []
    for degree in range(1, max_degree + 1):
        coeffs = fit_poly(x_train, y_train, degree)
        train_errors.append(mse(predict(coeffs, x_train), y_train))
        val_errors.append(mse(predict(coeffs, x_val), y_val))
    # TODO: pick the degree with the lowest validation error / scegli il grado con l'errore di validazione minimo
    best_degree = 1
    return best_degree, train_errors, val_errors


# Prova: 15 punti rumorosi di una curva, 100 punti di validazione / Try it: 15 noisy points of a curve, 100 validation points
rng = np.random.default_rng(0)
x_train = np.linspace(-1, 1, 15)
y_train = np.sin(2.6 * x_train + 0.6) + rng.normal(0, 0.3, 15)
x_val = rng.uniform(-1, 1, 100)
y_val = np.sin(2.6 * x_val + 0.6) + rng.normal(0, 0.3, 100)

best, train_err, val_err = select_degree(x_train, y_train, x_val, y_val, 12)
print("best degree:", best)
for degree, (e_train, e_val) in enumerate(zip(train_err, val_err), start=1):
    print(degree, round(e_train, 3), round(e_val, 3))
