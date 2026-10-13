import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  input: { it: 'Ingresso x{n}', en: 'Input x{n}' },
  batch: { it: 'Batch B (esempi insieme)', en: 'Batch B (examples together)' },
  controlsTitle: { it: 'Ingressi e batch', en: 'Inputs and batch' },
  stepTitle: { it: 'Passaggio in avanti (forward pass)', en: 'Forward pass' },
  readoutTitle: { it: 'Valori attuali', en: 'Current values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  computeTitle: { it: 'Calcolo del neurone selezionato', en: 'Computation of the selected neuron' },
  matrixTitle: { it: 'Lo stesso strato come prodotto di matrici', en: 'The same layer as a matrix product' },
  previewHint: {
    it: 'Muovi x₁ (con x₂ = 1): i valori della rete cambiano da sinistra a destra.',
    en: 'Move x₁ (with x₂ = 1): the values of the network change from left to right.',
  },
  selectHint: {
    it: 'Passa il mouse o usa Tab e Invio su un neurone per vedere come si calcola.',
    en: 'Hover, or use Tab and Enter on a neuron to see how it is computed.',
  },
  diagramRegion: { it: 'Diagramma della rete (scorrevole)', en: 'Network diagram (scrollable)' },
  layerInput: { it: 'Ingresso', en: 'Input' },
  layerHidden: { it: 'Nascosto {l}', en: 'Hidden {l}' },
  layerOutput: { it: 'Uscita', en: 'Output' },
  actReLU: { it: 'ReLU', en: 'ReLU' },
  actTanh: { it: 'tanh', en: 'tanh' },
  actIdentity: { it: 'identità', en: 'identity' },
  actSoftmax: { it: 'softmax', en: 'softmax' },
  neuronAria: {
    it: 'Neurone {j} dello strato {l}: preattivazione {z}, attivazione {a}.',
    en: 'Neuron {j} of layer {l}: pre-activation {z}, activation {a}.',
  },
  neuronAriaPending: {
    it: 'Neurone {j} dello strato {l}: non ancora calcolato nel passaggio in avanti.',
    en: 'Neuron {j} of layer {l}: not yet computed in the forward pass.',
  },
  neuronTitle: { it: 'Neurone {j} dello strato {l}', en: 'Neuron {j} of layer {l}' },
  notYet: {
    it: 'Questo strato non è ancora stato rivelato dal passaggio in avanti (premi "Un passo"), ma il calcolo qui sotto vale già.',
    en: 'This layer has not been revealed by the forward pass yet (press "One step"), but the computation below already holds.',
  },
  diagramAria: {
    it: 'Diagramma della rete {sizes}: {layers} strati. Le linee piene sono pesi positivi, le tratteggiate negativi. Uscita attuale: {out}.',
    en: 'Diagram of the {sizes} network: {layers} layers. Solid lines are positive weights, dashed lines negative ones. Current output: {out}.',
  },
  batchNote: {
    it: 'Il batch ha B = {b} colonne, una per esempio: qui è mostrata solo la prima (l’esempio impostato con gli slider), le altre colonne si calcolano allo stesso modo con la stessa W.',
    en: 'The batch has B = {b} columns, one per example: only the first one (the example set with the sliders) is shown here, the other columns are computed the same way with the same W.',
  },
  rowParams: { it: 'parametri', en: 'parameters' },
  rowShapes: { it: 'forme', en: 'shapes' },
  rowStep: { it: 'passo', en: 'step' },
  statusOutput: { it: 'Uscita', en: 'Output' },
  statusOff: { it: 'neuroni nascosti spenti', en: 'hidden neurons off' },
  statusClass: { it: 'Classe più probabile', en: 'Most likely class' },
  legendPositive: { it: 'Peso positivo (linea piena)', en: 'Positive weight (solid line)' },
  legendNegative: { it: 'Peso negativo (linea tratteggiata)', en: 'Negative weight (dashed line)' },
  legendOn: { it: 'Neurone acceso: più è scuro il riempimento, più è grande l’attivazione', en: 'Neuron on: the darker the fill, the larger the activation' },
  legendOff: { it: 'Neurone spento (ReLU = 0)', en: 'Switched-off neuron (ReLU = 0)' },
  legendSelected: { it: 'Neurone selezionato e i suoi pesi in ingresso', en: 'Selected neuron and its incoming weights' },
  howToRead: {
    it: 'Ogni colonna è uno strato; ogni cerchio è un neurone con il suo valore (l’attivazione). Le linee sono i pesi: lo spessore indica quanto è grande il peso, il tipo di linea il suo segno. Un neurone calcola la somma pesata dei valori dello strato precedente più il bias, poi applica l’attivazione. Selezionando un neurone vedi il calcolo con i numeri veri; sotto, lo stesso strato è scritto come prodotto di matrici W·A + b con le forme (righe × colonne) di ogni fattore. "Un passo" rivela gli strati uno alla volta, da sinistra a destra.',
    en: 'Each column is a layer; each circle is a neuron with its value (the activation). The lines are the weights: thickness shows how large the weight is, the line style its sign. A neuron computes the weighted sum of the values of the previous layer plus the bias, then applies the activation. Selecting a neuron shows the computation with the real numbers; below, the same layer is written as the matrix product W·A + b with the shape (rows × columns) of each factor. "One step" reveals the layers one at a time, from left to right.',
  },
} as const;
