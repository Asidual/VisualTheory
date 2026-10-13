def secant_slope(f, x, h):
    """it: pendenza della secante di f tra x e x + h: (f(x + h) - f(x)) / h.
    en: slope of the secant of f between x and x + h: (f(x + h) - f(x)) / h.

    f: funzione di un numero / function of one number
    x: punto / point
    h: larghezza della secante, diversa da 0 / width of the secant, not 0
    """
    # TODO: return the difference quotient / restituisci il rapporto incrementale
    return 0.0


# Prova: f(x) = x^2 in x = 1, la derivata vale 2 / Try it: f(x) = x^2 at x = 1, the derivative is 2
square = lambda x: x * x
for h in [1, 0.5, 0.1, 0.01, 0.001]:
    print(h, secant_slope(square, 1.0, h))
