def grad_cam(activations, gradients):
    """it: restituisce la mappa Grad-CAM H x W (lista di liste), prima di ogni normalizzazione.
    en: returns the H x W Grad-CAM map (list of lists), before any normalization.

    activations: K mappe A_k, ciascuna H x W (lista di liste) / K maps A_k, each H x W (list of lists)
    gradients:   K mappe dz/dA_k, stesse dimensioni / K maps dz/dA_k, same sizes
    """
    k = len(activations)
    h = len(activations[0])
    w = len(activations[0][0])
    # TODO 1: alpha_k = media spaziale del gradiente k-esimo / spatial mean of the k-th gradient
    alphas = [0.0] * k
    cam = []
    for i in range(h):
        row = []
        for j in range(w):
            # TODO 2: somma pesata alpha_k * A_k[i][j] su k, poi ReLU
            # TODO 2: weighted sum of alpha_k * A_k[i][j] over k, then ReLU
            row.append(0.0)
        cam.append(row)
    return cam


# Prova / Try it: due canali 2 x 2 / two 2 x 2 channels
A = [[[1, 0], [2, 1]], [[0, 3], [1, 0]]]
G = [[[0.2, 0.4], [0.0, 0.2]], [[-0.5, -0.1], [-0.3, -0.1]]]
print(grad_cam(A, G))
