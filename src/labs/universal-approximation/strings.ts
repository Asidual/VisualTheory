import type { Lang, LangText } from '../../i18n';
import type { Outcome, TargetId } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  neurons: { it: 'Neuroni nascosti m', en: 'Hidden neurons m' },
  addNeuron: { it: '+ neurone', en: '+ neuron' },
  removeNeuron: { it: '− neurone', en: '− neuron' },
  neuronButtons: { it: 'Aggiungi o togli un neurone', en: 'Add or remove one neuron' },
  targetGroup: { it: 'Funzione da approssimare', en: 'Function to approximate' },
  targets: {
    triangle: { it: 'Triangolo', en: 'Triangle' },
    sine: { it: 'Seno', en: 'Sine' },
    step: { it: 'Gradino', en: 'Step' },
    custom: { it: 'Mia curva', en: 'My curve' },
  } satisfies Record<TargetId, LangText>,
  showPieces: { it: 'Mostra i pezzi', en: 'Show the pieces' },
  resetCurve: { it: 'Ripristina la curva', en: 'Reset the curve' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori correnti', en: 'Current values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  chartTitle: { it: 'Funzione e uscita della rete', en: 'Target and network output' },
  errorTitle: { it: 'Errore al crescere dei neuroni', en: 'Error as neurons are added' },
  errorAxisX: { it: 'neuroni m', en: 'neurons m' },
  errorAxisY: { it: 'errore', en: 'error' },
  previewHint: {
    it: 'Aumenta il numero di neuroni m e guarda la rete avvicinarsi alla curva.',
    en: 'Increase the number of neurons m and watch the network close in on the curve.',
  },
  pointsHint: {
    it: 'Trascina un punto in verticale, oppure selezionalo con Tab e usa le frecce su e giù (Pagina su e giù per passi più grandi).',
    en: 'Drag a point vertically, or select it with Tab and use the up and down arrows (Page Up and Page Down for bigger steps).',
  },
  pointLabel: {
    it: 'Punto di controllo {k} di {n}, x = {x}',
    en: 'Control point {k} of {n}, x = {x}',
  },
  pointValue: { it: 'y = {y}', en: 'y = {y}' },
  pointsGroup: { it: 'Punti di controllo della curva', en: 'Control points of the curve' },
  chartAria: {
    it: 'Funzione bersaglio ({target}) e uscita di una rete con {m} neuroni ReLU nascosti. Errore massimo {max}, errore quadratico medio {mse}.',
    en: 'Target function ({target}) and output of a network with {m} hidden ReLU neurons. Maximum error {max}, mean squared error {mse}.',
  },
  errorAria: {
    it: 'Errore massimo e radice dell’errore quadratico medio in funzione del numero di neuroni, in scala logaritmica. Con {m} neuroni: errore massimo {max}.',
    en: 'Maximum error and root of the mean squared error against the number of neurons, on a logarithmic scale. With {m} neurons: maximum error {max}.',
  },
  legendTarget: { it: 'Funzione da approssimare', en: 'Function to approximate' },
  legendNetwork: { it: 'Uscita della rete', en: 'Network output' },
  legendPiece: { it: 'Un pezzo: un neurone per il suo peso', en: 'A piece: one neuron times its weight' },
  legendKnot: { it: 'Piega di un neurone (nodo)', en: 'Kink of a neuron (knot)' },
  legendMaxError: { it: 'Dove l’errore è massimo', en: 'Where the error is largest' },
  legendPoint: { it: 'Punto di controllo (trascinabile)', en: 'Control point (draggable)' },
  legendMaxErrorSeries: { it: 'Errore massimo', en: 'Maximum error' },
  legendRmseSeries: { it: '√MSE (errore tipico)', en: '√MSE (typical error)' },
  howToRead: {
    it: 'La linea tratteggiata lunga è la funzione da approssimare; la linea continua spessa è l’uscita della rete: una spezzata dritta a tratti. Ogni neurone ReLU aggiunge una piega nel punto marcato sull’asse, e il suo peso decide di quanto cambia la pendenza lì (con «Mostra i pezzi» vedi ogni neurone moltiplicato per il suo peso: la rete è la loro somma più una costante). Tutte le rampe aprono verso destra, quindi a sinistra della prima piega la rete è piatta. Il segmento verticale corto segna dove la rete sbaglia di più. Sotto, il grafico dell’errore (scala logaritmica) mostra l’errore massimo e il suo valore tipico √MSE per ogni numero di neuroni: se le due linee scendono insieme la rete migliora ovunque, se la prima resta ferma c’è un punto che non si riesce a sistemare.',
    en: 'The long dashed line is the function to approximate; the thick solid line is the network output: a piecewise straight line. Each ReLU neuron adds a kink at the point marked on the axis, and its weight sets how much the slope changes there (with “Show the pieces” you see each neuron times its weight: the network is their sum plus a constant). All ramps open to the right, so to the left of the first kink the network is flat. The short vertical segment marks where the network is most wrong. Below, the error chart (logarithmic scale) shows the maximum error and its typical value √MSE for every number of neurons: if the two lines fall together the network improves everywhere, if the first one stays put there is a spot that cannot be fixed.',
  },
  outcome: {
    exact: {
      label: { it: 'Esatto', en: 'Exact' },
      hint: {
        it: 'La rete coincide con la funzione: l’errore massimo è zero (a meno degli arrotondamenti). Le pieghe cadono dove servono.',
        en: 'The network equals the function: the maximum error is zero (up to rounding). The kinks fall where they are needed.',
      },
    },
    close: {
      label: { it: 'Vicino', en: 'Close' },
      hint: {
        it: 'L’errore massimo è sotto 0.1: la rete segue bene la curva.',
        en: 'The maximum error is below 0.1: the network follows the curve well.',
      },
    },
    rough: {
      label: { it: 'Ancora grezzo', en: 'Still rough' },
      hint: {
        it: 'Con m neuroni la rete ha al più m + 1 tratti dritti ed è piatta prima della prima piega: aggiungi neuroni.',
        en: 'With m neurons the network has at most m + 1 straight pieces and is flat before the first kink: add neurons.',
      },
    },
    stuck: {
      label: { it: 'Il salto resiste', en: 'The jump resists' },
      hint: {
        it: 'L’errore quadratico medio può scendere, ma l’errore massimo resta almeno 1/2: una rete continua non può saltare.',
        en: 'The mean squared error can fall, but the maximum error stays at least 1/2: a continuous network cannot jump.',
      },
    },
  } satisfies Record<Outcome, { label: LangText; hint: LangText }>,
};
