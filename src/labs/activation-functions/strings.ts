import type { Lang, LangText } from '../../i18n';
import type { ActivationId } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const activationNames: Record<ActivationId, LangText> = {
  sigmoid: { it: 'Sigmoide', en: 'Sigmoid' },
  tanh: { it: 'Tangente iperbolica (tanh)', en: 'Hyperbolic tangent (tanh)' },
  relu: { it: 'ReLU', en: 'ReLU' },
  leakyRelu: { it: 'Leaky ReLU (α = 0.01)', en: 'Leaky ReLU (α = 0.01)' },
  gelu: { it: 'GELU', en: 'GELU' },
};

export const strings = {
  x: { it: 'Cursore x (preattivazione)', en: 'Cursor x (pre-activation)' },
  depth: { it: 'Strati L nel prodotto delle derivate', en: 'Layers L in the derivative product' },
  logit: { it: 'Logit z{n}', en: 'Logit z{n}' },
  temperature: { it: 'Temperatura T', en: 'Temperature T' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori al cursore', en: 'Values at the cursor' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  functionTitle: { it: 'Funzione f(x)', en: 'Function f(x)' },
  derivativeTitle: { it: 'Derivata f′(x) e zone di saturazione', en: 'Derivative f′(x) and saturation zones' },
  softmaxTitle: { it: 'Softmax dei logit', en: 'Softmax of the logits' },
  previewHint: {
    it: 'Muovi x: la tangente mostra la pendenza, la fascia colorata la zona di saturazione.',
    en: 'Move x: the tangent shows the slope, the shaded band the saturation zone.',
  },
  chain: { it: 'prodotto delle derivate', en: 'derivative product' },
  satYes: { it: 'sì', en: 'yes' },
  satNo: { it: 'no', en: 'no' },
  saturated: { it: 'in saturazione', en: 'saturated' },
  activeZone: { it: 'zona attiva', en: 'active zone' },
  satQuestion: { it: 'In saturazione?', en: 'Saturated?' },
  functionAria: {
    it: 'Grafico di {names} per x tra −6 e 6. Il cursore è in x = {x}.',
    en: 'Chart of {names} for x between −6 and 6. The cursor is at x = {x}.',
  },
  derivativeAria: {
    it: 'Grafico delle derivate di {names} per x tra −6 e 6, con le zone di saturazione evidenziate. Il cursore è in x = {x}.',
    en: 'Chart of the derivatives of {names} for x between −6 and 6, with the saturation zones highlighted. The cursor is at x = {x}.',
  },
  previewAria: {
    it: 'Sigmoide e sua derivata per x tra −6 e 6, con la zona di saturazione evidenziata. Il cursore è in x = {x}: σ = {f}, σ′ = {df}.',
    en: 'Sigmoid and its derivative for x between −6 and 6, with the saturation zone highlighted. The cursor is at x = {x}: σ = {f}, σ′ = {df}.',
  },
  softmaxAria: {
    it: 'Istogramma delle probabilità softmax con temperatura {t}: {values}.',
    en: 'Bar chart of the softmax probabilities at temperature {t}: {values}.',
  },
  legendFunction: { it: 'Curva: la funzione f(x)', en: 'Curve: the function f(x)' },
  legendDerivative: { it: 'Curva della derivata f′(x), nel secondo grafico', en: 'Derivative curve f′(x), in the second chart' },
  legendTangent: { it: 'Retta tangente nel punto del cursore (pendenza = f′)', en: 'Tangent line at the cursor (slope = f′)' },
  legendCursor: { it: 'Cursore x', en: 'Cursor x' },
  legendZone: { it: 'Zona di saturazione: |f′| sotto il 10% del suo massimo', en: 'Saturation zone: |f′| below 10% of its maximum' },
  legendBar: { it: 'Probabilità softmax', en: 'Softmax probability' },
  howToRead: {
    it: 'Il primo grafico mostra f(x), il secondo la sua derivata f′(x), cioè la pendenza di f. Dove la derivata è vicina a zero (fascia colorata) il neurone è saturo: un cambiamento di x non cambia quasi l’uscita, e durante l’apprendimento quasi nessun gradiente passa da lì. Le strisce sotto il grafico delle derivate mostrano le zone di saturazione di ciascuna funzione, con lo stesso stile della curva. Il prodotto delle derivate indica di quanto verrebbe scalato un gradiente che attraversa L strati con la stessa preattivazione x (pesi ignorati).',
    en: 'The first chart shows f(x), the second its derivative f′(x), i.e. the slope of f. Where the derivative is close to zero (shaded band) the neuron is saturated: a change in x hardly changes the output, and during learning hardly any gradient flows through. The strips under the derivative chart show the saturation zones of each function, in the same style as its curve. The derivative product tells by how much a gradient crossing L layers with the same pre-activation x would be scaled (weights ignored).',
  },
  howToReadSoftmax: {
    it: ' Gli istogrammi in basso mostrano le probabilità softmax dei tre logit: sommano sempre a 1.',
    en: ' The bars at the bottom show the softmax probabilities of the three logits: they always add up to 1.',
  },
} as const;
