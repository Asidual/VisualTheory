import numpy as np


def softmax(x):
    """it: softmax stabile (sottrae il massimo prima di exp).
    en: stable softmax (subtracts the maximum before exp)."""
    x = np.asarray(x, dtype=float)
    e = np.exp(x - x.max())
    return e / e.sum()


def next_token_probs(logits, temperature=1.0, top_k=None, top_p=None):
    """it: distribuzione finale sul vocabolario dopo temperatura, top-k e top-p (in quest'ordine).
    en: final distribution over the vocabulary after temperature, top-k and top-p (in this order).

    logits:      array (N,) di punteggi grezzi / array (N,) of raw scores
    temperature: T >= 0; T = 0 significa greedy (argmax) / T = 0 means greedy (argmax)
    top_k:       tiene solo i k token più probabili (None = spento) / keep only the k most likely tokens (None = off)
    top_p:       tiene il più piccolo insieme di token con probabilità cumulata >= top_p (None = spento)
                 / keep the smallest set of tokens with cumulative probability >= top_p (None = off)
    Restituisce un array (N,) che somma a 1 / Returns an array (N,) that sums to 1.
    """
    logits = np.asarray(logits, dtype=float)

    # TODO 1: se temperature == 0 restituisci un vettore one-hot sul massimo (greedy)
    # TODO 1: if temperature == 0 return a one-hot vector on the maximum (greedy)

    # TODO 2: dividi i logit per la temperatura prima della softmax
    # TODO 2: divide the logits by the temperature before the softmax
    probs = softmax(logits)
    order = np.argsort(-probs, kind="stable")  # indici dal più al meno probabile / indices from most to least likely

    if top_k is not None:
        # TODO 3: tieni solo i top_k token più probabili (order[:top_k]), azzera gli altri e rinormalizza
        # TODO 3: keep only the top_k most likely tokens (order[:top_k]), zero out the others and renormalize
        pass

    if top_p is not None:
        # TODO 4: calcola la somma cumulata di probs[order]; tieni i primi n_keep token, dove n_keep è il
        #         primo indice (più 1) in cui la cumulata raggiunge top_p; azzera gli altri e rinormalizza
        # TODO 4: compute the cumulative sum of probs[order]; keep the first n_keep tokens, where n_keep is the
        #         first index (plus 1) at which the cumulative sum reaches top_p; zero out the others and renormalize
        pass

    return probs


# Prova: logit (3, 2, 1, 0) / Try it: logits (3, 2, 1, 0)
z = [3.0, 2.0, 1.0, 0.0]
print(np.round(next_token_probs(z), 4))
print(np.round(next_token_probs(z, temperature=0.5), 4))
print(np.round(next_token_probs(z, top_p=0.8), 4))
