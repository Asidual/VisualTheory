import math


class Value:
    """it: un numero che ricorda come è stato calcolato, per poter fare la backpropagation (stile micrograd).
    en: a number that remembers how it was computed, so it can do backpropagation (micrograd style).

    data: il valore / the value;  grad: dL/d(questo valore) / dL/d(this value)
    """

    def __init__(self, data, children=()):
        self.data = float(data)
        self.grad = 0.0
        self._children = children
        self._backward = lambda: None

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other))

        def _backward():
            # TODO 1: manda out.grad a self e a other moltiplicato per la derivata locale (1 e 1).
            #         Usa += (un nodo può essere usato più volte e i contributi si sommano).
            #         send out.grad to self and other times the local derivative (1 and 1).
            #         Use += (a node can be used several times and the contributions add up).
            pass

        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other))

        def _backward():
            # TODO 2: la derivata locale rispetto a self è other.data, quella rispetto a other è self.data
            #         the local derivative with respect to self is other.data, the one for other is self.data
            pass

        out._backward = _backward
        return out

    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + (-other)

    def __radd__(self, other):
        return self + other

    def __rmul__(self, other):
        return self * other

    def __rsub__(self, other):
        return other + (-self)

    def tanh(self):
        t = math.tanh(self.data)
        out = Value(t, (self,))

        def _backward():
            # già pronta: d tanh(a)/da = 1 - tanh(a)^2 / ready-made: d tanh(a)/da = 1 - tanh(a)^2
            self.grad += (1 - t**2) * out.grad

        out._backward = _backward
        return out

    def backward(self):
        # ordine topologico: ogni nodo dopo i suoi ingressi / topological order: every node after its inputs
        topo, visited = [], set()

        def build(v):
            if v not in visited:
                visited.add(v)
                for child in v._children:
                    build(child)
                topo.append(v)

        build(self)
        # TODO 3: metti il seme dL/dL = 1 in self.grad, poi chiama _backward() di ogni nodo in ordine inverso
        #         set the seed dL/dL = 1 in self.grad, then call _backward() of every node in reverse order


# Prova: L = (w*x + b - y)^2 con w=2, x=3, b=1, y=10 / Try it
w, x, b, y = Value(2), Value(3), Value(1), Value(10)
e = w * x + b - y
L = e * e
L.backward()
print("L =", L.data)
print("dL/dw, dL/dx, dL/db, dL/dy =", w.grad, x.grad, b.grad, y.grad)
