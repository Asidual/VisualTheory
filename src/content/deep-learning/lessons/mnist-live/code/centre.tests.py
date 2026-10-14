import numpy as np


def test_single_pixel_goes_to_the_center():
    """it: un solo pixel acceso finisce nel centro (4, 4) di una griglia 9 x 9
    en: a single lit pixel ends up in the center (4, 4) of a 9 x 9 grid"""
    img = np.zeros((9, 9))
    img[1, 7] = 1.0
    out = center_by_mass(img)
    assert out.shape == (9, 9), (
        f"it: la forma deve restare (9, 9), invece è {out.shape}\n"
        f"en: the shape must stay (9, 9), got {out.shape}"
    )
    assert out[4, 4] == 1.0 and out.sum() == 1.0, (
        f"it: atteso un solo pixel acceso in (4, 4), trovati {np.argwhere(out > 0).tolist()}\n"
        f"en: expected a single lit pixel at (4, 4), found {np.argwhere(out > 0).tolist()}"
    )


def test_rows_and_columns_are_not_swapped():
    """it: righe e colonne hanno ruoli diversi: un pixel in riga 0, colonna 2 va in (4, 4)
    en: rows and columns play different roles: a pixel at row 0, column 2 goes to (4, 4)"""
    img = np.zeros((9, 9))
    img[0, 2] = 5.0
    out = center_by_mass(img)
    assert out[4, 4] == 5.0 and out.sum() == 5.0, (
        f"it: atteso il pixel (4, 4) = 5, trovati {np.argwhere(out > 0).tolist()}\n"
        f"en: expected pixel (4, 4) = 5, found {np.argwhere(out > 0).tolist()}"
    )


def test_block_in_a_28_by_28_image():
    """it: un blocco 3 x 3 in alto a destra di una griglia 28 x 28 finisce attorno al pixel 14
    en: a 3 x 3 block at the top right of a 28 x 28 grid ends up around pixel 14"""
    img = np.zeros((28, 28))
    img[3:6, 20:23] = 1.0  # baricentro (4, 21) / center of mass (4, 21)
    out = center_by_mass(img)
    assert np.all(out[13:16, 13:16] == 1.0) and out.sum() == 9.0, (
        f"it: atteso il blocco nelle righe e colonne 13-15, i pixel accesi sono in {np.argwhere(out > 0).tolist()}\n"
        f"en: expected the block in rows and columns 13-15, the lit pixels are at {np.argwhere(out > 0).tolist()}"
    )


def test_rounding_is_to_the_nearest_integer():
    """it: lo spostamento si arrotonda all'intero più vicino, non si tronca
    en: the shift is rounded to the nearest integer, not truncated"""
    img = np.zeros((9, 9))
    img[1, 4] = 3.0
    img[2, 4] = 1.0  # baricentro in riga 1.25, spostamento 2.75 -> 3 / center of mass at row 1.25, shift 2.75 -> 3
    out = center_by_mass(img)
    assert out[4, 4] == 3.0 and out[5, 4] == 1.0 and out.sum() == 4.0, (
        f"it: atteso 3 in (4, 4) e 1 in (5, 4), trovati {np.argwhere(out > 0).tolist()}\n"
        f"en: expected 3 at (4, 4) and 1 at (5, 4), found {np.argwhere(out > 0).tolist()}"
    )


def test_what_leaves_the_frame_is_lost_without_wrapping():
    """it: ciò che esce dal riquadro si perde: niente avvolgimento sul lato opposto (np.roll)
    en: whatever leaves the frame is lost: no wrap-around to the opposite side (np.roll)"""
    img = np.zeros((8, 8))
    img[1, 1] = 10.0
    img[7, 7] = 1.0  # baricentro (1.55, 1.55), spostamento (+2, +2): il pixel in (7, 7) esce / shift (+2, +2): the pixel at (7, 7) leaves
    out = center_by_mass(img)
    assert out[3, 3] == 10.0, (
        f"it: il pixel forte doveva andare in (3, 3), trovati {np.argwhere(out >= 10).tolist()}\n"
        f"en: the strong pixel should go to (3, 3), found {np.argwhere(out >= 10).tolist()}"
    )
    assert out.sum() == 10.0 and out[1, 1] == 0.0, (
        f"it: il pixel debole doveva sparire, ma la somma è {out.sum()} (con np.roll comparirebbe in (1, 1))\n"
        f"en: the weak pixel should disappear, but the sum is {out.sum()} (np.roll would bring it back at (1, 1))"
    )


def test_input_is_not_modified_and_output_is_a_new_array():
    """it: l'ingresso non viene modificato e il risultato è un array nuovo, anche se non serve alcuno spostamento
    en: the input is not modified and the result is a new array, even when no shift is needed"""
    img = np.zeros((9, 9))
    img[1, 7] = 1.0
    before = img.copy()
    center_by_mass(img)
    assert np.array_equal(img, before), (
        "it: l'ingresso è stato modificato sul posto: costruisci un nuovo array\n"
        "en: the input was modified in place: build a new array"
    )
    centerd = np.zeros((9, 9))
    centerd[4, 4] = 2.0
    out = center_by_mass(centerd)
    assert out is not centerd and not np.shares_memory(out, centerd), (
        "it: anche quando l'immagine è già centrata devi restituire una copia, non lo stesso array\n"
        "en: even when the image is already centerd you must return a copy, not the same array"
    )
    out[0, 0] = 99.0
    assert centerd[0, 0] == 0.0, (
        "it: modificare il risultato ha cambiato l'ingresso: i due array condividono memoria\n"
        "en: changing the result changed the input: the two arrays share memory"
    )


def test_empty_image():
    """it: un'immagine senza inchiostro resta vuota (niente divisione per zero)
    en: an image with no ink stays empty (no division by zero)"""
    empty = np.zeros((6, 6))
    out = center_by_mass(empty)
    assert out.shape == (6, 6) and np.all(out == 0.0), (
        "it: un'immagine vuota deve restare vuota, senza NaN\n"
        "en: an empty image must stay empty, with no NaN"
    )
    assert out is not empty and not np.shares_memory(out, empty), (
        "it: anche per un'immagine vuota il risultato deve essere una copia, non lo stesso array\n"
        "en: even for an empty image the result must be a copy, not the same array"
    )
