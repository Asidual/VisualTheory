def _grid(h, w):
    return [[w * r + c for c in range(w)] for r in range(h)]


def test_num_tokens_vit_b16():
    """it: un'immagine 224 x 224 con patch 16 x 16 dà 196 patch e 197 token con [CLS]
    en: a 224 x 224 image with 16 x 16 patches gives 196 patches and 197 tokens with [CLS]"""
    assert num_tokens(224, 224, 16) == 197, (
        f"it: attesi 14 * 14 + 1 = 197 token, ottenuti {num_tokens(224, 224, 16)} (hai dimenticato il token [CLS]?)\n"
        f"en: expected 14 * 14 + 1 = 197 tokens, got {num_tokens(224, 224, 16)} (did you forget the [CLS] token?)"
    )
    assert num_tokens(224, 224, 16, cls=False) == 196, (
        f"it: con cls=False servono 196 token, ottenuti {num_tokens(224, 224, 16, cls=False)}\n"
        f"en: with cls=False expected 196 tokens, got {num_tokens(224, 224, 16, cls=False)}"
    )


def test_num_tokens_rectangular_and_lab():
    """it: immagini non quadrate e il caso del laboratorio (28 x 28, patch 7: 17 token)
    en: non-square images and the lab case (28 x 28, patch 7: 17 tokens)"""
    assert num_tokens(28, 28, 7) == 17, (
        f"it: 28 x 28 con patch 7 dà 16 + 1 = 17 token, ottenuti {num_tokens(28, 28, 7)}\n"
        f"en: 28 x 28 with patch 7 gives 16 + 1 = 17 tokens, got {num_tokens(28, 28, 7)}"
    )
    assert num_tokens(32, 64, 16) == 9, (
        f"it: 32 x 64 con patch 16 dà 2 * 4 + 1 = 9 token, ottenuti {num_tokens(32, 64, 16)}\n"
        f"en: 32 x 64 with patch 16 gives 2 * 4 + 1 = 9 tokens, got {num_tokens(32, 64, 16)}"
    )


def test_not_divisible_raises():
    """it: se p non divide altezza e larghezza entrambe le funzioni sollevano ValueError
    en: if p does not divide the height and the width both functions raise ValueError"""
    calls = (
        lambda: num_tokens(28, 28, 8),
        lambda: num_tokens(28, 30, 7),
        lambda: patchify(_grid(5, 4), 2),
        lambda: patchify(_grid(4, 6), 4),
    )
    for call in calls:
        try:
            call()
        except ValueError:
            continue
        except Exception as error:
            raise AssertionError(
                f"it: attesa ValueError, ottenuta {type(error).__name__}\n"
                f"en: expected ValueError, got {type(error).__name__}"
            )
        raise AssertionError(
            "it: una dimensione non divisibile per p deve sollevare ValueError\n"
            "en: a size that p does not divide must raise ValueError"
        )


def test_patchify_row_major_square():
    """it: su 4 x 4 con p = 2 le patch sono in ordine di riga e i pixel di ogni patch per righe
    en: on 4 x 4 with p = 2 the patches are in row-major order and the pixels of each patch row by row"""
    got = patchify(_grid(4, 4), 2)
    want = [[0, 1, 4, 5], [2, 3, 6, 7], [8, 9, 12, 13], [10, 11, 14, 15]]
    assert len(got) == 4, (
        f"it: servono 4 patch, ottenute {len(got)}\n"
        f"en: expected 4 patches, got {len(got)}"
    )
    assert got == want, (
        f"it: attese {want}, ottenute {got}. Controlla l'ordine delle patch (prima la riga, poi la colonna) e quello dei pixel\n"
        f"en: expected {want}, got {got}. Check the order of the patches (row first, then column) and of the pixels"
    )


def test_patchify_rectangular_rejects_column_major():
    """it: su 4 x 6 con p = 2 ci sono 2 righe e 3 colonne di patch: l'ordine per colonne è sbagliato
    en: on 4 x 6 with p = 2 there are 2 rows and 3 columns of patches: column-major order is wrong"""
    got = patchify(_grid(4, 6), 2)
    want = [[0, 1, 6, 7], [2, 3, 8, 9], [4, 5, 10, 11], [12, 13, 18, 19], [14, 15, 20, 21], [16, 17, 22, 23]]
    assert got == want, (
        f"it: attese {want}, ottenute {got}. Le patch vanno lette da sinistra a destra, poi dall'alto in basso\n"
        f"en: expected {want}, got {got}. Patches must be read left to right, then top to bottom"
    )


def test_patchify_whole_image_and_size():
    """it: con p uguale al lato c'è una sola patch e ogni patch ha p * p valori
    en: with p equal to the side there is a single patch and every patch has p * p values"""
    image = _grid(3, 3)
    assert patchify(image, 3) == [list(range(9))], (
        f"it: con p = 3 su 3 x 3 attesa una patch [0..8], ottenuto {patchify(image, 3)}\n"
        f"en: with p = 3 on 3 x 3 expected one patch [0..8], got {patchify(image, 3)}"
    )
    parts = patchify(_grid(6, 6), 3)
    assert len(parts) == 4 and all(len(x) == 9 for x in parts), (
        f"it: servono 4 patch da 9 valori, ottenute lunghezze {[len(x) for x in parts]}\n"
        f"en: expected 4 patches of 9 values, got lengths {[len(x) for x in parts]}"
    )
