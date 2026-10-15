def conv_params(k, c_in, c_out, bias=True):
    """it: parametri di una convoluzione k x k da c_in a c_out canali: pesi k*k*c_in*c_out, più un bias per canale di uscita se bias=True.
    en: parameters of a k x k convolution from c_in to c_out channels: k*k*c_in*c_out weights, plus one bias per output channel if bias=True.
    """
    # TODO: count the weights and, if bias is True, the biases / conta i pesi e, se bias è True, i bias
    return 0


def stack_receptive_field(kernel_sizes, strides):
    """it: campo recettivo (pixel per asse) di una pila di strati: r = 1 + somma di (k_l - 1) * j_{l-1}, con il salto j_l = prodotto degli stride fino a l.
    en: receptive field (pixels per axis) of a stack of layers: r = 1 + sum of (k_l - 1) * j_{l-1}, with the jump j_l = product of the strides up to l.
    """
    r = 1
    jump = 1
    for k, s in zip(kernel_sizes, strides):
        # TODO: grow r with the jump of the layers BEFORE this one, then update the jump
        # TODO: fai crescere r con il salto degli strati PRECEDENTI a questo, poi aggiorna il salto
        pass
    return r


def separable_params(k, c_in, c_out):
    """it: parametri di una convoluzione depthwise separabile, senza bias: depthwise k*k*c_in + pointwise c_in*c_out.
    en: parameters of a depthwise separable convolution, without biases: depthwise k*k*c_in + pointwise c_in*c_out.
    """
    # TODO: depthwise part + pointwise part / parte depthwise + parte pointwise
    return 0


# Prova / Try it: tre 3x3 contro una 7x7 con 64 canali / three 3x3 against one 7x7 with 64 channels
print(conv_params(7, 64, 64, bias=False), 3 * conv_params(3, 64, 64, bias=False))
print(stack_receptive_field([3, 3, 3], [1, 1, 1]), stack_receptive_field([3, 3, 3], [2, 1, 1]))
print(separable_params(3, 256, 256), conv_params(3, 256, 256, bias=False))
