import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  w1: { it: 'Peso w₁', en: 'Weight w₁' },
  w2: { it: 'Peso w₂', en: 'Weight w₂' },
  bias: { it: 'Bias b', en: 'Bias b' },
  eta: { it: 'Learning rate η', en: 'Learning rate η' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  trainTitle: { it: 'Regola del percettrone', en: 'Perceptron rule' },
  readoutTitle: { it: 'Valori attuali', en: 'Current values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  trainOne: { it: 'Allena un passo', en: 'Train one step' },
  trainAuto: { it: 'Allena fino alla fine', en: 'Train until it stops' },
  trainPause: { it: 'Pausa', en: 'Pause' },
  resetWeights: { it: 'Azzera i pesi', en: 'Zero the weights' },
  previewHint: {
    it: 'Sposta il bias b: la retta scorre e i punti cambiano lato.',
    en: 'Move the bias b: the line slides and points switch sides.',
  },
  dragHint: {
    it: 'Trascina sul grafico per spostare la retta (cambia solo b), oppure usa gli slider.',
    en: 'Drag on the chart to slide the line (only b changes), or use the sliders.',
  },
  accuracyLabel: { it: 'acc.', en: 'acc.' },
  updatesLabel: { it: 'aggiornamenti', en: 'updates' },
  chartAria: {
    it: 'Piano (x₁, x₂) con {n} punti di due classi e la retta di decisione {eq} = 0. Punti classificati bene: {ok} su {n}.',
    en: 'The (x₁, x₂) plane with {n} points from two classes and the decision line {eq} = 0. Points classified correctly: {ok} of {n}.',
  },
  chartAriaNoLine: {
    it: 'Piano (x₁, x₂) con {n} punti di due classi. Con w₁ = w₂ = 0 non c’è una retta: tutti i punti ricevono la stessa risposta. Punti classificati bene: {ok} su {n}.',
    en: 'The (x₁, x₂) plane with {n} points from two classes. With w₁ = w₂ = 0 there is no line: every point gets the same answer. Points classified correctly: {ok} of {n}.',
  },
  legendClass1: { it: 'Classe 1 (cerchio)', en: 'Class 1 (circle)' },
  legendClass0: { it: 'Classe 0 (quadrato)', en: 'Class 0 (square)' },
  legendLine: { it: 'Retta di decisione w·x + b = 0', en: 'Decision line w·x + b = 0' },
  legendArrow: { it: 'Vettore dei pesi w (perpendicolare alla retta)', en: 'Weight vector w (perpendicular to the line)' },
  legendWrong: { it: 'Punto classificato male', en: 'Misclassified point' },
  legendUpdated: { it: 'Ultimo punto usato per l’aggiornamento', en: 'Last point used for an update' },
  legendTrail: { it: 'Posizioni precedenti della retta', en: 'Previous positions of the line' },
  legendRegion: { it: 'Zona in cui il neurone risponde 1', en: 'Region where the neuron answers 1' },
  howToRead: {
    it: 'Ogni punto è un esempio con due ingressi (x₁, x₂). Il percettrone risponde 1 se w₁x₁ + w₂x₂ + b ≥ 0, cioè dalla parte della zona colorata, e 0 dall’altra. La retta è il confine tra le due risposte e la freccia w, perpendicolare alla retta, indica verso dove la somma pesata cresce. Un anello tratteggiato segna un punto sbagliato: la regola di apprendimento ne sceglie uno alla volta e sposta la retta per correggerlo.',
    en: 'Each point is an example with two inputs (x₁, x₂). The perceptron answers 1 if w₁x₁ + w₂x₂ + b ≥ 0, i.e. on the shaded side, and 0 on the other. The line is the boundary between the two answers, and the arrow w, perpendicular to the line, points where the weighted sum grows. A dashed ring marks a wrong point: the learning rule picks one at a time and moves the line to fix it.',
  },
  statusAll: {
    it: 'Tutti i {n} punti sono classificati correttamente.',
    en: 'All {n} points are classified correctly.',
  },
  statusAllAfter: {
    it: 'Tutti i {n} punti sono classificati correttamente, dopo {k} aggiornamenti: il percettrone si è fermato.',
    en: 'All {n} points are classified correctly, after {k} updates: the perceptron has stopped.',
  },
  statusSome: {
    it: '{e} punti sbagliati su {n}.',
    en: '{e} of {n} points are wrong.',
  },
  statusStuck: {
    it: 'Dopo {k} aggiornamenti ci sono ancora {e} punti sbagliati su {n}: la retta continua a girare e non converge.',
    en: 'After {k} updates {e} of {n} points are still wrong: the line keeps turning and does not converge.',
  },
  statusLabel: {
    all: { it: 'Separati', en: 'Separated' },
    some: { it: 'In corso', en: 'In progress' },
    stuck: { it: 'Non converge', en: 'Not converging' },
  },
} as const;
