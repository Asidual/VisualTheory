import numpy as np


def predict(w, b, x):
    """it: risposta del percettrone, 1 se w·x + b >= 0, altrimenti 0.
    en: the perceptron's answer, 1 if w·x + b >= 0, otherwise 0."""
    return 1 if np.dot(w, x) + b >= 0 else 0


def train_perceptron(X, y, eta=1.0, epochs=20):
    """it: allena un percettrone con la regola w <- w + eta*(y - y_hat)*x. Restituisce (w, b, errori_per_epoca).
    en: trains a perceptron with the rule w <- w + eta*(y - y_hat)*x. Returns (w, b, errors_per_epoch).

    X: array (n, d) degli ingressi / array (n, d) of inputs
    y: array (n,) di 0 e 1 / array (n,) of 0s and 1s
    Si parte da w = 0 e b = 0; ogni epoca scorre gli esempi nell'ordine dato e si ferma
    appena un'epoca non ha errori. / Start from w = 0 and b = 0; each epoch scans the examples
    in the given order and training stops as soon as an epoch has no errors.
    """
    X = np.asarray(X, dtype=float)
    w = np.zeros(X.shape[1])
    b = 0.0
    errors_per_epoch = []
    for _ in range(epochs):
        errors = 0
        for x_i, y_i in zip(X, y):
            y_hat = predict(w, b, x_i)
            if y_hat != y_i:
                errors += 1
                w = w + eta * (y_i - y_hat) * x_i  # w <- w + eta (y - y_hat) x
                b = b + eta * (y_i - y_hat)  # b <- b + eta (y - y_hat)
        errors_per_epoch.append(errors)
        if errors == 0:
            break
    return w, b, errors_per_epoch


# Prova: la funzione AND sui quattro angoli del quadrato / Try it: the AND function on the four corners of the square
X_and = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
y_and = np.array([0, 0, 0, 1])
w, b, errors = train_perceptron(X_and, y_and)
print("w =", w, "b =", b)
print("errori per epoca / errors per epoch:", errors)
