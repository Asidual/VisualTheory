import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  pointX: { it: 'Punto x', en: 'Point x' },
  pointW: { it: 'Peso w', en: 'Weight w' },
  h: { it: 'Larghezza della secante h', en: 'Secant width h' },
  gainA: { it: 'Ingranaggio interno a (u = a·x)', en: 'Inner gear a (u = a·x)' },
  inputX: { it: 'Input x', en: 'Input x' },
  biasB: { it: 'Bias b', en: 'Bias b' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori nel punto scelto', en: 'Values at the chosen point' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  curveTitle: { it: 'La curva, la tangente e la secante', en: 'The curve, the tangent and the secant' },
  gearsTitle: { it: 'Gli ingranaggi della regola della catena', en: 'The gears of the chain rule' },
  previewHint: {
    it: 'Sposta il punto: la tangente segue la curva e la sua inclinazione è la derivata.',
    en: 'Move the point: the tangent follows the curve and its tilt is the derivative.',
  },
  previewAria: {
    it: 'Parabola y = x² con la retta tangente nel punto x = {t}: la pendenza è {slope}.',
    en: 'Parabola y = x² with the tangent line at x = {t}: the slope is {slope}.',
  },
  curveAria: {
    it: 'Grafico di {formula} rispetto a {v}. Nel punto {v} = {t} il valore è {y}; la tangente ha pendenza {slope}; la secante di larghezza {h} ha pendenza {secant}.',
    en: 'Chart of {formula} against {v}. At {v} = {t} the value is {y}; the tangent has slope {slope}; the secant of width {h} has slope {secant}.',
  },
  gearsAria: {
    it: 'Diagramma a ingranaggi: uno spostamento {dt} su {v} diventa {du} su u dopo l’ingranaggio interno (moltiplica per {g}) e {dy} su y dopo quello esterno (moltiplica per {f}). Variazione reale di y: {actual}.',
    en: 'Gear diagram: a nudge of {dt} on {v} becomes {du} on u after the inner gear (times {g}) and {dy} on y after the outer one (times {f}). Actual change of y: {actual}.',
  },
  cogInner: { it: '× g′ =', en: '× g′ =' },
  cogOuter: { it: '× f′(u) =', en: '× f′(u) =' },
  barActual: { it: 'reale', en: 'actual' },
  statusActiveLabel: { it: 'Pendenza {slope}', en: 'Slope {slope}' },
  statusActiveHint: {
    it: 'Un piccolo cambiamento di {v} cambia y di circa {slope} volte tanto.',
    en: 'A small change of {v} changes y by about {slope} times as much.',
  },
  statusFlatLabel: { it: 'Curva quasi piatta', en: 'Almost flat curve' },
  statusFlatHint: {
    it: 'La pendenza è quasi 0: un cambiamento di {v} quasi non arriva a y.',
    en: 'The slope is almost 0: a change of {v} barely reaches y.',
  },
  legendCurve: { it: 'Curva y', en: 'Curve y' },
  legendTangent: { it: 'Tangente (pendenza = derivata)', en: 'Tangent (slope = derivative)' },
  legendSecant: { it: 'Secante di larghezza h', en: 'Secant of width h' },
  legendPoint: { it: 'Punto della tangente', en: 'Tangent point' },
  legendPoint2: { it: 'Secondo punto della secante', en: 'Secant’s second point' },
  legendBar: { it: 'Spostamenti: d{v}, du, dy (lunghezze in proporzione)', en: 'Nudges: d{v}, du, dy (lengths in proportion)' },
  legendBarActual: { it: 'Variazione reale di y', en: 'Actual change of y' },
  legendCog: { it: 'Ingranaggio: moltiplicatore locale', en: 'Gear: local multiplier' },
  howToRead: {
    it: 'Nel grafico in alto la linea piena è la curva y, la retta continua scura è la tangente nel punto scelto (la sua pendenza è la derivata) e la retta tratteggiata è la secante che unisce il punto a quello a distanza h: stringendo h le due rette si sovrappongono. Nel diagramma sotto un piccolo spostamento della variabile (barra in alto) passa in un primo ingranaggio, che lo moltiplica per la derivata locale g′, e poi in un secondo che lo moltiplica per f′(u). La barra finale è la variazione di y prevista; il contorno tratteggiato è quella reale. Le lunghezze sono in proporzione tra loro, non in scala assoluta.',
    en: 'In the chart on top the solid line is the curve y, the dark straight line is the tangent at the chosen point (its slope is the derivative) and the dashed line is the secant joining that point to the one at distance h: as h shrinks the two lines overlap. In the diagram below a small change of the variable (top bar) goes through a first gear, which multiplies it by the local derivative g′, and then through a second one that multiplies it by f′(u). The last bar is the predicted change of y; the dashed outline is the actual one. Lengths are in proportion to each other, not on an absolute scale.',
  },
} as const;
