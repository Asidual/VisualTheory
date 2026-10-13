import numpy as np


def test_one_update():
    """it: un aggiornamento su [2, 4, 6, 8] con alpha = 0.1 dà media 0.5 e varianza 1.5667
    en: one update on [2, 4, 6, 8] with alpha = 0.1 gives mean 0.5 and variance 1.5667"""
    x = np.array([[2.0], [4.0], [6.0], [8.0]])
    m, v = update_running(np.array([0.0]), np.array([1.0]), x, 0.1)
    assert np.allclose(m, [0.5]), (
        f"it: media attesa 0.5 = 0.9 * 0 + 0.1 * 5, ottenuta {m}\n"
        f"en: expected mean 0.5 = 0.9 * 0 + 0.1 * 5, got {m}"
    )
    assert np.allclose(v, [1.5667], atol=1e-3), (
        f"it: varianza attesa 1.5667 = 0.9 * 1 + 0.1 * 6.667 (varianza con 1/(B-1)), ottenuta {v}\n"
        f"en: expected variance 1.5667 = 0.9 * 1 + 0.1 * 6.667 (variance with 1/(B-1)), got {v}"
    )


def test_alpha_is_the_weight_of_the_new_batch():
    """it: alpha = 1 restituisce le statistiche del batch, alpha = 0 lascia tutto com'era
    en: alpha = 1 returns the batch statistics, alpha = 0 leaves everything as it was"""
    x = np.array([[2.0, 1.0], [4.0, 1.0], [6.0, 4.0], [8.0, 6.0]])
    run_mean, run_var = np.array([10.0, -3.0]), np.array([2.0, 5.0])
    m1, v1 = update_running(run_mean, run_var, x, 1.0)
    assert np.allclose(m1, x.mean(axis=0)) and np.allclose(v1, x.var(axis=0, ddof=1)), (
        f"it: con alpha = 1 attese le statistiche del batch, ottenute {m1} e {v1}\n"
        f"en: with alpha = 1 the batch statistics were expected, got {m1} and {v1}"
    )
    m0, v0 = update_running(run_mean, run_var, x, 0.0)
    assert np.allclose(m0, run_mean) and np.allclose(v0, run_var), (
        f"it: con alpha = 0 attesi i valori vecchi, ottenuti {m0} e {v0}\n"
        f"en: with alpha = 0 the old values were expected, got {m0} and {v0}"
    )


def test_arguments_are_not_modified():
    """it: la funzione non modifica gli array che riceve
    en: the function does not modify the arrays it receives"""
    x = np.array([[2.0], [4.0], [6.0], [8.0]])
    run_mean, run_var = np.array([3.0]), np.array([2.0])
    x0, m0, v0 = x.copy(), run_mean.copy(), run_var.copy()
    update_running(run_mean, run_var, x, 0.2)
    assert np.array_equal(run_mean, m0) and np.array_equal(run_var, v0), (
        f"it: run_mean e run_var sono cambiati ({run_mean}, {run_var}): non usare *= o += sugli argomenti\n"
        f"en: run_mean and run_var changed ({run_mean}, {run_var}): do not use *= or += on the arguments"
    )
    assert np.array_equal(x, x0), (
        f"it: il batch x è cambiato: {x.tolist()}\n"
        f"en: the batch x changed: {x.tolist()}"
    )


def test_converges_to_the_true_statistics():
    """it: ripetendo l'aggiornamento con lo stesso batch si arriva alle statistiche del batch
    en: repeating the update with the same batch reaches the batch statistics"""
    x = np.array([[2.0], [4.0], [6.0], [8.0]])
    m, v = np.array([0.0]), np.array([1.0])
    for _ in range(100):
        m, v = update_running(m, v, x, 0.1)
    assert np.allclose(m, [5.0], atol=1e-3) and np.allclose(v, [20 / 3], atol=1e-3), (
        f"it: dopo 100 aggiornamenti attesi media 5 e varianza 6.667, ottenute {m} e {v}\n"
        f"en: after 100 updates expected mean 5 and variance 6.667, got {m} and {v}"
    )


def test_several_features():
    """it: ogni feature (colonna) ha la propria media e la propria varianza correnti
    en: every feature (column) has its own running mean and variance"""
    x = np.array([[1.0, 100.0, 0.0], [3.0, 100.0, 4.0]])
    m, v = update_running(np.zeros(3), np.ones(3), x, 0.5)
    assert np.allclose(m, [1.0, 50.0, 1.0]) and np.allclose(v, [1.5, 0.5, 4.5]), (
        f"it: attese medie [1, 50, 1] e varianze [1.5, 0.5, 4.5], ottenute {m} e {v}\n"
        f"en: expected means [1, 50, 1] and variances [1.5, 0.5, 4.5], got {m} and {v}"
    )
