def test_stop_is_best_plus_patience():
    """it: dopo l'ultimo miglioramento (epoca 4) il training si ferma esattamente `patience` epoche dopo
    en: after the last improvement (epoch 4) training stops exactly `patience` epochs later"""
    losses = [0.90, 0.60, 0.45, 0.40, 0.41, 0.43, 0.42, 0.44]
    for patience, expected in [(1, (4, 5)), (2, (4, 6)), (3, (4, 7))]:
        got = early_stopping(losses, patience)
        assert got == expected, (
            f"it: con pazienza {patience} atteso {expected} (migliore 4, stop 4 + {patience}), ottenuto {got}\n"
            f"en: with patience {patience} expected {expected} (best 4, stop 4 + {patience}), got {got}"
        )


def test_returns_the_best_epoch_not_the_stop_epoch():
    """it: best_epoch è l'epoca con la loss migliore, non quella dello stop
    en: best_epoch is the epoch with the best loss, not the stop epoch"""
    best_epoch, stop_epoch = early_stopping([0.9, 0.5, 0.3, 0.35, 0.4, 0.45], patience=2)
    assert best_epoch == 3, (
        f"it: i pesi da ripristinare sono quelli dell'epoca 3 (loss 0.3), non dell'epoca {best_epoch}\n"
        f"en: the weights to restore are those of epoch 3 (loss 0.3), not of epoch {best_epoch}"
    )
    assert stop_epoch == 5, (
        f"it: lo stop è all'epoca 5 (3 + 2), ottenuto {stop_epoch}\n"
        f"en: the stop is at epoch 5 (3 + 2), got {stop_epoch}"
    )


def test_min_delta_ignores_small_gains():
    """it: con min_delta = 0.01 i miglioramenti piccoli non contano: migliore all'epoca 2, stop alla 5
    en: with min_delta = 0.01 small gains do not count: best at epoch 2, stop at 5"""
    losses = [0.50, 0.40, 0.395, 0.392, 0.45, 0.46, 0.47]
    without = early_stopping(losses, 3, 0.0)
    assert without == (4, 7), (
        f"it: senza soglia atteso (4, 7), ottenuto {without}\n"
        f"en: without a threshold expected (4, 7), got {without}"
    )
    got = early_stopping(losses, 3, 0.01)
    assert got == (2, 5), (
        f"it: con min_delta = 0.01 atteso (2, 5), ottenuto {got}\n"
        f"en: with min_delta = 0.01 expected (2, 5), got {got}"
    )


def test_gain_is_measured_against_the_best_not_the_previous_loss():
    """it: il miglioramento si misura rispetto alla migliore loss, non a quella dell'epoca precedente
    en: the gain is measured against the best loss, not against the previous epoch's loss"""
    got = early_stopping([1.0, 0.95, 0.91, 0.87], patience=2, min_delta=0.1)
    assert got == (1, 3), (
        f"it: 0.95 e 0.91 non battono 1.0 - 0.1 = 0.9: atteso (1, 3), ottenuto {got}\n"
        f"en: 0.95 and 0.91 do not beat 1.0 - 0.1 = 0.9: expected (1, 3), got {got}"
    )


def test_a_tie_is_not_an_improvement():
    """it: una loss uguale alla migliore non è un miglioramento
    en: a loss equal to the best one is not an improvement"""
    got = early_stopping([0.5, 0.4, 0.4, 0.4], patience=2)
    assert got == (2, 4), (
        f"it: atteso (2, 4), ottenuto {got}\n"
        f"en: expected (2, 4), got {got}"
    )


def test_wait_resets_after_an_improvement():
    """it: ogni miglioramento azzera il conteggio delle epoche di attesa
    en: every improvement resets the count of waiting epochs"""
    got = early_stopping([0.9, 0.8, 0.85, 0.7, 0.75, 0.6], patience=2)
    assert got == (6, 6), (
        f"it: i due peggioramenti non sono consecutivi, quindi non si ferma: atteso (6, 6), ottenuto {got}\n"
        f"en: the two bad epochs are not consecutive, so it does not stop: expected (6, 6), got {got}"
    )


def test_patience_never_used_up():
    """it: se la pazienza non si esaurisce, lo stop è l'ultima epoca
    en: if the patience is never used up, the stop is the last epoch"""
    always_falling = early_stopping([0.9, 0.8, 0.7, 0.6], patience=2)
    assert always_falling == (4, 4), (
        f"it: curva sempre in discesa: atteso (4, 4), ottenuto {always_falling}\n"
        f"en: always falling curve: expected (4, 4), got {always_falling}"
    )
    got = early_stopping([0.5, 0.4, 0.41, 0.42], patience=5)
    assert got == (2, 4), (
        f"it: pazienza 5 ma solo 2 epoche di attesa: atteso (2, 4), ottenuto {got}\n"
        f"en: patience 5 but only 2 waiting epochs: expected (2, 4), got {got}"
    )


def test_first_epoch_always_counts():
    """it: la prima epoca è sempre la migliore finora, anche con una soglia grande
    en: the first epoch is always the best so far, even with a large threshold"""
    for min_delta in (0.0, 5.0):
        got = early_stopping([0.5, 0.6, 0.7], patience=2, min_delta=min_delta)
        assert got == (1, 3), (
            f"it: con min_delta={min_delta} atteso (1, 3), ottenuto {got}\n"
            f"en: with min_delta={min_delta} expected (1, 3), got {got}"
        )
