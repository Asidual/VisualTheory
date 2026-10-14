import numpy as np


def center_by_mass(img):
    """it: sposta l'immagine di un numero INTERO di pixel in modo che il baricentro cada sul pixel
    (h // 2, w // 2). Restituisce una NUOVA immagine (stessa forma, sfondo 0); ciò che esce dal riquadro
    si perde, niente "avvolgimento" sul lato opposto. L'ingresso non va modificato.
    en: moves the image by a WHOLE number of pixels so that its center of mass lands on pixel
    (h // 2, w // 2). Returns a NEW image (same shape, background 0); whatever leaves the frame is lost,
    with no wrap-around to the opposite side. The input must not be modified.

    img: array 2D con valori >= 0 / 2D array with values >= 0
    """
    img = np.asarray(img, dtype=float)
    h, w = img.shape
    mass = img.sum()
    if mass == 0:
        return img.copy()  # niente inchiostro: niente baricentro / no ink: no center of mass
    rows = np.arange(h)[:, None]
    cols = np.arange(w)[None, :]
    cy = (img * rows).sum() / mass  # baricentro, riga / center of mass, row
    cx = (img * cols).sum() / mass  # baricentro, colonna / center of mass, column

    dy = int(np.rint(h // 2 - cy))  # traslazione intera / whole-pixel shift
    dx = int(np.rint(w // 2 - cx))

    out = np.zeros_like(img)
    # Finestra di origine e di destinazione: ciò che esce dal riquadro viene scartato.
    # Source and destination windows: whatever leaves the frame is dropped.
    src_r = slice(max(0, -dy), max(0, min(h, h - dy)))
    dst_r = slice(max(0, dy), max(0, min(h, h + dy)))
    src_c = slice(max(0, -dx), max(0, min(w, w - dx)))
    dst_c = slice(max(0, dx), max(0, min(w, w + dx)))
    out[dst_r, dst_c] = img[src_r, src_c]
    return out


# Prova: un punto in alto a destra di una griglia 9 x 9 / Try it: a dot at the top right of a 9 x 9 grid
demo = np.zeros((9, 9))
demo[1, 7] = 1.0
moved = center_by_mass(demo)
print(np.argwhere(moved > 0))  # atteso / expected: [[4 4]]
