def num_tokens(h, w, p, cls=True):
    """it: numero di token che il Transformer vede per un'immagine h x w tagliata in patch p x p:
    una per patch, più il token [CLS] se cls è True. Se p non divide h o w solleva ValueError.
    en: number of tokens the Transformer sees for an h x w image cut in p x p patches:
    one per patch, plus the [CLS] token if cls is True. Raises ValueError if p does not divide h or w.
    """
    # TODO: check that p divides h and w (otherwise raise ValueError) / controlla che p divida h e w (altrimenti ValueError)
    # TODO: count the patches and add the [CLS] token if requested / conta le patch e aggiungi [CLS] se richiesto
    return 0


def patchify(image, p):
    """it: taglia image (lista di righe, ogni riga è una lista di numeri) in patch p x p e restituisce la lista
    delle patch appiattite, in ordine di riga (da sinistra a destra, poi dall'alto in basso); i pixel di ogni
    patch sono letti per righe. Se p non divide altezza e larghezza solleva ValueError.
    en: cuts image (a list of rows, each a list of numbers) in p x p patches and returns the list of flattened
    patches in row-major order (left to right, then top to bottom); the pixels of each patch are read row by row.
    Raises ValueError if p does not divide the height and the width.
    """
    h, w = len(image), len(image[0])
    patches = []
    # TODO: for every patch (row of patches first, then column) collect its p x p pixels row by row
    # TODO: per ogni patch (prima la riga di patch, poi la colonna) raccogli i suoi p x p pixel riga per riga
    return patches


# Prova: un'immagine 4 x 4 con i numeri 0..15 / Try it: a 4 x 4 image with the numbers 0..15
image = [[4 * r + c for c in range(4)] for r in range(4)]
print(patchify(image, 2))
print(num_tokens(224, 224, 16))
