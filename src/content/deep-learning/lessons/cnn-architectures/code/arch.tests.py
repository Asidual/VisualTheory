def test_conv_weights():
    """it: i pesi di una convoluzione senza bias sono k*k*c_in*c_out
    en: the weights of a convolution without biases are k*k*c_in*c_out"""
    assert conv_params(3, 64, 128, bias=False) == 73728, (
        f"it: 3x3 da 64 a 128 canali senza bias: atteso 9*64*128 = 73728, ottenuto {conv_params(3, 64, 128, bias=False)}\n"
        f"en: 3x3 from 64 to 128 channels without biases: expected 9*64*128 = 73728, got {conv_params(3, 64, 128, bias=False)}"
    )
    assert conv_params(1, 256, 64, bias=False) == 16384, (
        f"it: 1x1 da 256 a 64 canali: atteso 16384, ottenuto {conv_params(1, 256, 64, bias=False)}\n"
        f"en: 1x1 from 256 to 64 channels: expected 16384, got {conv_params(1, 256, 64, bias=False)}"
    )


def test_conv_uses_k_squared():
    """it: il kernel ha k*k pesi per coppia di canali, non k
    en: the kernel has k*k weights per pair of channels, not k"""
    assert conv_params(7, 1, 1, bias=False) == 49, (
        f"it: una 7x7 su un canale ha 49 pesi (k al quadrato), ottenuto {conv_params(7, 1, 1, bias=False)}\n"
        f"en: a 7x7 on one channel has 49 weights (k squared), got {conv_params(7, 1, 1, bias=False)}"
    )
    assert conv_params(5, 3, 16, bias=False) == 1200, (
        f"it: 5x5 da 3 a 16 canali: atteso 25*3*16 = 1200, ottenuto {conv_params(5, 3, 16, bias=False)}\n"
        f"en: 5x5 from 3 to 16 channels: expected 25*3*16 = 1200, got {conv_params(5, 3, 16, bias=False)}"
    )


def test_conv_counts_the_biases():
    """it: con bias=True (il valore predefinito) si aggiunge un bias per canale di uscita
    en: with bias=True (the default) one bias per output channel is added"""
    assert conv_params(3, 64, 128) == 73856, (
        f"it: con i bias atteso 73728 + 128 = 73856, ottenuto {conv_params(3, 64, 128)}\n"
        f"en: with the biases expected 73728 + 128 = 73856, got {conv_params(3, 64, 128)}"
    )
    assert conv_params(7, 64, 64) == 200768 and conv_params(7, 64, 64, bias=False) == 200704, (
        f"it: 7x7 a 64 canali: atteso 200768 con i bias e 200704 senza, ottenuto {conv_params(7, 64, 64)} e {conv_params(7, 64, 64, bias=False)}\n"
        f"en: 7x7 at 64 channels: expected 200768 with the biases and 200704 without, got {conv_params(7, 64, 64)} and {conv_params(7, 64, 64, bias=False)}"
    )


def test_three_3x3_against_one_7x7():
    """it: tre 3x3 hanno meno pesi di una 7x7 e lo stesso campo recettivo
    en: three 3x3 have fewer weights than one 7x7 and the same receptive field"""
    stack = 3 * conv_params(3, 64, 64, bias=False)
    assert stack == 110592, (
        f"it: tre 3x3 a 64 canali senza bias: atteso 110592, ottenuto {stack}\n"
        f"en: three 3x3 at 64 channels without biases: expected 110592, got {stack}"
    )
    assert stack_receptive_field([3, 3, 3], [1, 1, 1]) == 7, (
        f"it: tre 3x3 senza stride vedono 7 pixel, ottenuto {stack_receptive_field([3, 3, 3], [1, 1, 1])}\n"
        f"en: three 3x3 without stride see 7 pixels, got {stack_receptive_field([3, 3, 3], [1, 1, 1])}"
    )


def test_receptive_field_without_stride():
    """it: senza stride il campo recettivo cresce di k-1 per strato
    en: without stride the receptive field grows by k-1 per layer"""
    assert stack_receptive_field([5], [1]) == 5, (
        f"it: un solo strato 5x5 ha campo 5, ottenuto {stack_receptive_field([5], [1])}\n"
        f"en: a single 5x5 layer has field 5, got {stack_receptive_field([5], [1])}"
    )
    assert stack_receptive_field([3, 3], [1, 1]) == 5, (
        f"it: due 3x3 senza stride: atteso 5, ottenuto {stack_receptive_field([3, 3], [1, 1])}\n"
        f"en: two 3x3 without stride: expected 5, got {stack_receptive_field([3, 3], [1, 1])}"
    )


def test_receptive_field_uses_the_strides():
    """it: lo stride di uno strato fa crescere il campo degli strati che vengono dopo
    en: the stride of a layer makes the field of the layers that come after grow"""
    assert stack_receptive_field([3, 3, 3], [2, 1, 1]) == 11, (
        f"it: tre 3x3 con stride 2 nel primo: atteso 1 + 2 + 2*2 + 2*2 = 11, ottenuto {stack_receptive_field([3, 3, 3], [2, 1, 1])}\n"
        f"en: three 3x3 with stride 2 in the first: expected 1 + 2 + 2*2 + 2*2 = 11, got {stack_receptive_field([3, 3, 3], [2, 1, 1])}"
    )
    assert stack_receptive_field([3, 3, 3], [1, 1, 2]) == 7, (
        f"it: lo stride 2 nell'ultimo strato non cambia il suo campo: atteso 7, ottenuto {stack_receptive_field([3, 3, 3], [1, 1, 2])}\n"
        f"en: stride 2 in the last layer does not change its own field: expected 7, got {stack_receptive_field([3, 3, 3], [1, 1, 2])}"
    )
    lenet = stack_receptive_field([5, 2, 5, 2], [1, 2, 1, 2])
    assert lenet == 16, (
        f"it: LeNet (conv 5, pool 2, conv 5, pool 2) ha campo 16, ottenuto {lenet}\n"
        f"en: LeNet (conv 5, pool 2, conv 5, pool 2) has field 16, got {lenet}"
    )


def test_vgg16_receptive_field():
    """it: il campo recettivo dell'ultimo pooling di VGG-16 è 212
    en: the receptive field of the last pooling of VGG-16 is 212"""
    kernels, strides = [], []
    for convs in [2, 2, 3, 3, 3]:
        kernels += [3] * convs + [2]
        strides += [1] * convs + [2]
    got = stack_receptive_field(kernels, strides)
    assert got == 212, (
        f"it: VGG-16 (13 convoluzioni 3x3 e 5 pooling 2x2): atteso 212, ottenuto {got}\n"
        f"en: VGG-16 (13 3x3 convolutions and 5 2x2 poolings): expected 212, got {got}"
    )


def test_separable_params():
    """it: depthwise k*k*c_in più pointwise c_in*c_out
    en: depthwise k*k*c_in plus pointwise c_in*c_out"""
    assert separable_params(3, 256, 256) == 67840, (
        f"it: 3x3 con 256 canali: atteso 9*256 + 256*256 = 67840, ottenuto {separable_params(3, 256, 256)}\n"
        f"en: 3x3 with 256 channels: expected 9*256 + 256*256 = 67840, got {separable_params(3, 256, 256)}"
    )
    assert separable_params(3, 128, 256) == 33920, (
        f"it: da 128 a 256 canali: atteso 9*128 + 128*256 = 33920, ottenuto {separable_params(3, 128, 256)}\n"
        f"en: from 128 to 256 channels: expected 9*128 + 128*256 = 33920, got {separable_params(3, 128, 256)}"
    )


def test_separable_ratio():
    """it: il rapporto con la convoluzione normale è 1/c_out + 1/k^2, qualunque sia c_in
    en: the ratio to the normal convolution is 1/c_out + 1/k^2, whatever c_in is"""
    for c_in in (8, 64, 512):
        ratio = separable_params(5, c_in, 128) / conv_params(5, c_in, 128, bias=False)
        assert abs(ratio - (1 / 128 + 1 / 25)) < 1e-12, (
            f"it: con k=5, c_out=128 e c_in={c_in} atteso 1/128 + 1/25 = {1 / 128 + 1 / 25:.6f}, ottenuto {ratio:.6f}\n"
            f"en: with k=5, c_out=128 and c_in={c_in} expected 1/128 + 1/25 = {1 / 128 + 1 / 25:.6f}, got {ratio:.6f}"
        )
