def early_stopping(val_losses, patience, min_delta=0.0):
    """it: val_losses[0] è la loss di validazione dopo l'epoca 1, val_losses[1] dopo l'epoca 2, ecc.
    Restituisce (best_epoch, stop_epoch), con le epoche numerate da 1:
    - best_epoch: l'epoca i cui pesi si ripristinano (l'ultimo miglioramento);
    - stop_epoch: l'epoca in cui l'addestramento si ferma (l'ultima epoca se la pazienza non si esaurisce mai).
    Una loss è un miglioramento solo se è minore della migliore di PIÙ di min_delta.
    en: val_losses[0] is the validation loss after epoch 1, val_losses[1] after epoch 2, and so on.
    Returns (best_epoch, stop_epoch), epochs numbered from 1:
    - best_epoch: the epoch whose weights are restored (the last improvement);
    - stop_epoch: the epoch where training stops (the last epoch if the patience is never used up).
    A loss is an improvement only if it is smaller than the best one by MORE than min_delta.
    """
    best = float("inf")  # la migliore loss finora / the best loss so far
    best_epoch = 0
    wait = 0  # epoche dall'ultimo miglioramento / epochs since the last improvement
    for epoch, loss in enumerate(val_losses, start=1):
        # TODO: se la loss è un miglioramento aggiorna best e best_epoch e azzera wait;
        #       altrimenti incrementa wait e, quando wait raggiunge la pazienza, restituisci (best_epoch, epoch).
        # TODO: if the loss is an improvement update best and best_epoch and reset wait;
        #       otherwise increment wait and, when wait reaches the patience, return (best_epoch, epoch).
        pass
    return best_epoch, len(val_losses)


# Prova / Try it
losses = [0.90, 0.60, 0.45, 0.40, 0.41, 0.43, 0.42, 0.44]
print(early_stopping(losses, patience=3))
