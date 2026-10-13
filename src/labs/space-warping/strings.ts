import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  stage: { it: 'Stadio t del passaggio in avanti', en: 'Stage t of the forward pass' },
  linear: { it: 'Senza tanh (stessi pesi, attivazione = identità)', en: 'No tanh (same weights, activation = identity)' },
  controlsTitle: { it: 'Cosa mostrare', en: 'What to show' },
  readoutTitle: { it: 'Valori attuali', en: 'Current values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  lossTitle: { it: 'Loss durante l’addestramento', en: 'Loss during training' },
  lossAxisX: { it: 'log₁₀(epoca + 1)', en: 'log₁₀(epoch + 1)' },
  lossAxisY: { it: 'loss', en: 'loss' },
  seriesTrain: { it: 'Loss sul training', en: 'Training loss' },
  seriesVal: { it: 'Loss sulla validazione', en: 'Validation loss' },
  previewHint: {
    it: 'Muovi lo stadio: dai dati originali (0) allo spazio trasformato dalla rete (2).',
    en: 'Move the stage: from the original data (0) to the space transformed by the network (2).',
  },
  stageInput: { it: 'ingresso (dati originali)', en: 'input (original data)' },
  stageAffine: { it: 'passo lineare dello strato {l}', en: 'linear step of layer {l}' },
  stageActivation: { it: 'dopo la tanh dello strato {l}', en: 'after the tanh of layer {l}' },
  stageActivationLinear: { it: 'dopo lo strato {l} (senza tanh)', en: 'after layer {l} (no tanh)' },
  loading: { it: 'Caricamento dell’addestramento precalcolato…', en: 'Loading the precomputed training…' },
  rowStage: { it: 'stadio', en: 'stage' },
  rowEpoch: { it: 'epoca', en: 'epoch' },
  rowAccuracy: { it: 'acc. training', en: 'train acc.' },
  rowValAccuracy: { it: 'acc. validazione', en: 'val. acc.' },
  rowBestLine: { it: 'migliore retta qui', en: 'best line here' },
  rowCeiling: { it: 'migliore retta sull’ingresso', en: 'best line on the input' },
  statusLine: {
    it: 'In questo stadio la migliore retta classifica bene il {here}% dei punti (sull’ingresso: {input}%).',
    en: 'At this stage the best line classifies {here}% of the points correctly (on the input: {input}%).',
  },
  statusSeparable: { it: 'Separabili da una retta', en: 'Separable by a line' },
  statusNot: { it: 'Non separabili da una retta', en: 'Not separable by a line' },
  chartAria: {
    it: 'Il piano dopo lo stadio {t} ({stage}), epoca {epoch}: la griglia trasformata, {n} punti di due classi e il confine di decisione della rete. Accuratezza sul training {acc}%.',
    en: 'The plane at stage {t} ({stage}), epoch {epoch}: the transformed grid, {n} points of two classes and the network’s decision boundary. Training accuracy {acc}%.',
  },
  lossAria: {
    it: 'Grafico della loss di training e di validazione in scala logaritmica durante le epoche.',
    en: 'Chart of the training and validation loss on a logarithmic scale across the epochs.',
  },
  legendClass1: { it: 'Classe 1 (cerchio)', en: 'Class 1 (circle)' },
  legendClass0: { it: 'Classe 0 (quadrato)', en: 'Class 0 (square)' },
  legendVal: { it: 'Contorno vuoto: punto di validazione, non usato per addestrare', en: 'Hollow outline: validation point, not used for training' },
  legendGrid: { it: 'Griglia del piano originale', en: 'Grid of the original plane' },
  legendAxisX: { it: 'Asse orizzontale originale (y = 0)', en: 'Original horizontal axis (y = 0)' },
  legendAxisY: { it: 'Asse verticale originale (x = 0)', en: 'Original vertical axis (x = 0)' },
  legendBoundary: { it: 'Confine di decisione della rete', en: 'Decision boundary of the network' },
  howToRead: {
    it: 'Ogni punto è un esempio; i colori e le forme sono le classi. La griglia grigia è il piano originale: seguendola vedi come lo spazio viene trasformato. Il cursore "stadio" percorre il calcolo della rete: gli stadi dispari sono trasformazioni lineari (la griglia ruota, si stira, si sposta, ma resta fatta di rette), quelli pari applicano la tanh (le linee si incurvano e tutto viene schiacciato in un quadrato). La linea scura è il confine di decisione della rete, tracciato nell’ingresso e trasportato nello stadio scelto: nell’ultimo stadio diventa una retta, perché l’ultimo neurone è un percettrone che lavora sullo spazio trasformato. Il player riavvolge l’addestramento: a epoca 0 i pesi sono casuali. Un numero «×N» accanto a un punto indica che lì sono sovrapposti N punti (succede quando la tanh schiaccia una classe in un angolo).',
    en: 'Every point is an example; colours and shapes are the classes. The grey grid is the original plane: following it you see how space is transformed. The "stage" slider walks through the network’s computation: odd stages are linear maps (the grid rotates, stretches, shifts, but stays made of straight lines), even stages apply the tanh (lines bend and everything is squeezed into a square). The dark line is the network’s decision boundary, drawn on the input and carried to the chosen stage: at the last stage it becomes a straight line, because the last neuron is a perceptron working on the transformed space. The player rewinds the training: at epoch 0 the weights are random. A number “×N” next to a spot means N points are stacked there (this happens when the tanh squeezes a class into a corner).',
  },
} as const;
