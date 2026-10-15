def conv_params(k, c_in, c_out, bias=True):
    """it: parametri di una convoluzione k x k da c_in a c_out canali: pesi k*k*c_in*c_out, più un bias per canale di uscita se bias=True.
    en: parameters of a k x k convolution from c_in to c_out channels: k*k*c_in*c_out weights, plus one bias per output channel if bias=True.
    """
    weights = k * k * c_in * c_out
    return weights + (c_out if bias else 0)


def stack_receptive_field(kernel_sizes, strides):
    """it: campo recettivo (pixel per asse) di una pila di strati: r = 1 + somma di (k_l - 1) * j_{l-1}, con il salto j_l = prodotto degli stride fino a l.
    en: receptive field (pixels per axis) of a stack of layers: r = 1 + sum of (k_l - 1) * j_{l-1}, with the jump j_l = product of the strides up to l.
    """
    r = 1
    jump = 1
    for k, s in zip(kernel_sizes, strides):
        r += (k - 1) * jump  # the jump of the layers BEFORE this one
        jump *= s
    return r


def separable_params(k, c_in, c_out):
    """it: parametri di una convoluzione depthwise separabile, senza bias: depthwise k*k*c_in + pointwise c_in*c_out.
    en: parameters of a depthwise separable convolution, without biases: depthwise k*k*c_in + pointwise c_in*c_out.
    """
    return k * k * c_in + c_in * c_out


# Prova / Try it: tre 3x3 contro una 7x7 con 64 canali / three 3x3 against one 7x7 with 64 channels
print(conv_params(7, 64, 64, bias=False), 3 * conv_params(3, 64, 64, bias=False))
print(stack_receptive_field([3, 3, 3], [1, 1, 1]), stack_receptive_field([3, 3, 3], [2, 1, 1]))
print(separable_params(3, 256, 256), conv_params(3, 256, 256, bias=False))
