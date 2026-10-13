import numpy as np


def weight_std(method, n_in, n_out):
    """it: deviazione standard sigma_w dei pesi di uno strato che trasforma n_in valori in n_out valori.
    method: "lecun" (varianza 1/n_in), "xavier" (varianza 2/(n_in + n_out)), "he" (varianza 2/n_in).
    Attenzione: le formule danno la VARIANZA, la funzione restituisce la deviazione standard.
    en: standard deviation sigma_w of the weights of a layer that maps n_in values to n_out values.
    method: "lecun" (variance 1/n_in), "xavier" (variance 2/(n_in + n_out)), "he" (variance 2/n_in).
    Careful: the formulas give the VARIANCE, the function returns the standard deviation."""
    if method == "lecun":
        variance = 1.0 / n_in
    elif method == "xavier":
        variance = 2.0 / (n_in + n_out)
    elif method == "he":
        variance = 2.0 / n_in
    else:
        raise ValueError(f"unknown method: {method}")
    return np.sqrt(variance)


def init_weights(method, n_in, n_out, rng):
    """it: matrice n_out x n_in con pesi N(0, sigma_w^2). en: n_out x n_in matrix with N(0, sigma_w^2) weights."""
    return weight_std(method, n_in, n_out) * rng.standard_normal((n_out, n_in))


def relu_rms_per_layer(method, n=256, depth=20, batch=128, seed=0):
    """it: radice del momento secondo delle attivazioni ReLU, strato per strato.
    en: root of the second moment of the ReLU activations, layer by layer."""
    rng = np.random.default_rng(seed)
    a = rng.standard_normal((n, batch))
    result = []
    for _ in range(depth):
        a = np.maximum(0.0, init_weights(method, n, n, rng) @ a)
        result.append(float(np.sqrt(np.mean(a**2))))
    return result


# Prova / Try it
print("lecun, n_in=100:", weight_std("lecun", 100, 50), " (atteso / expected 0.1)")
for method in ["xavier", "he"]:
    rms = relu_rms_per_layer(method)
    print(method, "-> strato 1, 10, 20 / layer 1, 10, 20:", round(rms[0], 4), round(rms[9], 4), round(rms[19], 4))
