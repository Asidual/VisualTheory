import math


def test_add_gradients():
    """it: per c = a + b, la derivata di c rispetto ad a e a b è 1
    en: for c = a + b, the derivative of c with respect to a and b is 1"""
    a, b = Value(2), Value(3)
    c = a + b
    c.backward()
    assert c.data == 5.0, (
        f"it: il valore di a + b deve essere 5, ottenuto {c.data}\n"
        f"en: the value of a + b must be 5, got {c.data}"
    )
    assert a.grad == 1.0 and b.grad == 1.0, (
        f"it: atteso a.grad = b.grad = 1, ottenuto {a.grad} e {b.grad}\n"
        f"en: expected a.grad = b.grad = 1, got {a.grad} and {b.grad}"
    )


def test_mul_gradients():
    """it: per c = a * b, la derivata rispetto ad a è b e rispetto a b è a
    en: for c = a * b, the derivative with respect to a is b and with respect to b is a"""
    a, b = Value(2), Value(3)
    c = a * b
    c.backward()
    assert a.grad == 3.0 and b.grad == 2.0, (
        f"it: atteso a.grad = 3 (= b) e b.grad = 2 (= a), ottenuto {a.grad} e {b.grad}\n"
        f"en: expected a.grad = 3 (= b) and b.grad = 2 (= a), got {a.grad} and {b.grad}"
    )


def test_seed_is_one():
    """it: il nodo da cui parte il backward ha gradiente 1 (dL/dL = 1)
    en: the node the backward pass starts from has gradient 1 (dL/dL = 1)"""
    a = Value(4)
    c = a * a
    c.backward()
    assert c.grad == 1.0, (
        f"it: c.grad deve valere 1 dopo c.backward(), vale {c.grad}\n"
        f"en: c.grad must be 1 after c.backward(), it is {c.grad}"
    )


def test_accumulation_when_a_node_is_used_twice():
    """it: in f = a*b + a il nodo a è usato due volte: df/da = b + 1 = 4
    en: in f = a*b + a the node a is used twice: df/da = b + 1 = 4"""
    a, b = Value(2), Value(3)
    f = a * b + a
    f.backward()
    assert f.data == 8.0, (
        f"it: il valore di a*b + a deve essere 8, ottenuto {f.data}\n"
        f"en: the value of a*b + a must be 8, got {f.data}"
    )
    assert a.grad == 4.0, (
        f"it: a.grad deve valere 3 + 1 = 4, vale {a.grad}. Hai usato = invece di += ?\n"
        f"en: a.grad must be 3 + 1 = 4, it is {a.grad}. Did you use = instead of += ?"
    )
    assert b.grad == 2.0, (
        f"it: b.grad deve valere 2, vale {b.grad}\n"
        f"en: b.grad must be 2, it is {b.grad}"
    )


def test_square_by_reuse():
    """it: y = x * x usa x due volte, quindi dy/dx = 2x = 6 per x = 3
    en: y = x * x uses x twice, so dy/dx = 2x = 6 for x = 3"""
    x = Value(3)
    y = x * x
    y.backward()
    assert x.grad == 6.0, (
        f"it: atteso dy/dx = 6, ottenuto {x.grad}\n"
        f"en: expected dy/dx = 6, got {x.grad}"
    )


def test_lesson_example():
    """it: L = (w*x + b - y)^2 con w=2, x=3, b=1, y=10 dà L = 9 e gradienti -18, -12, -6, 6
    en: L = (w*x + b - y)^2 with w=2, x=3, b=1, y=10 gives L = 9 and gradients -18, -12, -6, 6"""
    w, x, b, y = Value(2), Value(3), Value(1), Value(10)
    e = w * x + b - y
    L = e * e
    L.backward()
    assert L.data == 9.0, (
        f"it: la loss deve valere 9, vale {L.data}\n"
        f"en: the loss must be 9, it is {L.data}"
    )
    got = (w.grad, x.grad, b.grad, y.grad)
    assert got == (-18.0, -12.0, -6.0, 6.0), (
        f"it: atteso (dL/dw, dL/dx, dL/db, dL/dy) = (-18, -12, -6, 6), ottenuto {got}\n"
        f"en: expected (dL/dw, dL/dx, dL/db, dL/dy) = (-18, -12, -6, 6), got {got}"
    )


def _neuron_loss(w, x, b, y):
    """Costruisce L = (tanh(w x + b) - y)^2 con i numeri dati / builds L = (tanh(w x + b) - y)^2 with the given numbers."""
    return ((w * x + b).tanh() - y) * ((w * x + b).tanh() - y)


def test_tanh_neuron_matches_finite_differences():
    """it: i gradienti di un neurone con tanh coincidono con le differenze finite
    en: the gradients of a neuron with tanh match finite differences"""
    values = {"w": 0.5, "x": 2.0, "b": -0.5, "y": -1.0}
    nodes = {name: Value(v) for name, v in values.items()}
    L = _neuron_loss(nodes["w"], nodes["x"], nodes["b"], nodes["y"])
    L.backward()
    h = 1e-6
    for name, node in nodes.items():
        up, down = dict(values), dict(values)
        up[name] += h
        down[name] -= h
        numeric = (
            _neuron_loss(*[Value(up[k]) for k in "wxby"]).data
            - _neuron_loss(*[Value(down[k]) for k in "wxby"]).data
        ) / (2 * h)
        assert abs(node.grad - numeric) < 1e-5, (
            f"it: gradiente di {name}: backprop {node.grad:.6f}, differenza finita {numeric:.6f}\n"
            f"en: gradient of {name}: backprop {node.grad:.6f}, finite difference {numeric:.6f}"
        )
    assert abs(nodes["w"].grad - 4.599515) < 1e-5, (
        f"it: atteso dL/dw = 4.5995, ottenuto {nodes['w'].grad}\n"
        f"en: expected dL/dw = 4.5995, got {nodes['w'].grad}"
    )
