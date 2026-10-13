import numpy as np


def conv2d(image, kernel):
    """it: cross-correlazione "valid" (senza padding, passo 1) di un'immagine con un kernel.
    en: "valid" cross-correlation (no padding, stride 1) of an image with a kernel.

    image:  array 2D (H, W) / 2D array (H, W)
    kernel: array 2D (k, k) / 2D array (k, k)
    return: array (H - k + 1, W - k + 1) / array (H - k + 1, W - k + 1)
    """
    image = np.asarray(image, dtype=float)
    kernel = np.asarray(kernel, dtype=float)
    kh, kw = kernel.shape
    out = np.zeros((image.shape[0] - kh + 1, image.shape[1] - kw + 1))
    for i in range(out.shape[0]):
        for j in range(out.shape[1]):
            patch = image[i:i + kh, j:j + kw]
            # TODO: out[i, j] = sum of the element-wise products patch * kernel
            #       somma dei prodotti elemento per elemento tra patch e kernel
            pass
    return out


# Prova: l'esempio della lezione, Sobel x su un'immagine 4x4 / Try it: the lesson's example, Sobel x on a 4x4 image
X = [[1, 2, 0, 1], [0, 1, 3, 1], [2, 1, 0, 2], [1, 0, 1, 3]]
K = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]
print(conv2d(X, K))  # atteso / expected: [[ 3.  0.] [-1.  5.]]
