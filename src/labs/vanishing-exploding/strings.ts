import type { Lang, LangText } from '../../i18n';
import type { Activation, Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  depth: { it: 'Profondità L (strati)', en: 'Depth L (layers)' },
  scale: { it: 'Scala dei pesi c (× He/Xavier)', en: 'Weight scale c (× He/Xavier)' },
  threshold: { it: 'Soglia di clipping τ', en: 'Clipping threshold τ' },
  activation: { it: 'Attivazione φ', en: 'Activation φ' },
  clipping: { it: 'Gradient clipping', en: 'Gradient clipping' },
  clipOn: { it: 'Attivo', en: 'On' },
  clipOff: { it: 'Spento', en: 'Off' },
  quantity: { it: 'Cosa mostrano le barre', en: 'What the bars show' },
  quantityWeights: { it: 'Gradiente dei pesi', en: 'Weight gradient' },
  quantityDelta: { it: 'Segnale δ', en: 'Signal δ' },
  activationNames: {
    sigmoid: { it: 'Sigmoide', en: 'Sigmoid' },
    tanh: { it: 'tanh', en: 'tanh' },
    relu: { it: 'ReLU', en: 'ReLU' },
  } satisfies Record<Activation, LangText>,
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori misurati', en: 'Measured values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  chartTitleWeights: {
    it: 'Norma del gradiente di ogni strato (scala logaritmica)',
    en: 'Gradient norm of every layer (log scale)',
  },
  chartTitleDelta: {
    it: 'Norma del segnale d’errore di ogni strato (scala logaritmica)',
    en: 'Norm of the error signal of every layer (log scale)',
  },
  previewHint: {
    it: 'Muovi la profondità: ogni strato in più taglia il gradiente di un fattore circa 4.',
    en: 'Move the depth: every extra layer cuts the gradient by a factor of about 4.',
  },
  xLabel: { it: 'strato l  (1 = ingresso, L = uscita)', en: 'layer l  (1 = input, L = output)' },
  xLabelBackward: { it: '← la backpropagation parte da destra', en: '← backpropagation starts on the right' },
  totalLabel: { it: 'totale', en: 'total' },
  beforeLabel: { it: 'prima', en: 'before' },
  afterLabel: { it: 'dopo', en: 'after' },
  thresholdLabel: { it: 'τ', en: 'τ' },
  regionLabel: { it: 'Grafico a barre, scorrevole in orizzontale', en: 'Bar chart, scrolls horizontally' },
  chartAriaWeights: {
    it: 'Barre della norma del gradiente dei pesi per ognuno dei {L} strati, in scala logaritmica, con {act}. Strato 1: {first}. Strato {L}: {last}. Rapporto r = {r}. Norma totale prima del clipping {total}.',
    en: 'Bars of the weight gradient norm for each of the {L} layers, on a log scale, with {act}. Layer 1: {first}. Layer {L}: {last}. Ratio r = {r}. Total norm before clipping {total}.',
  },
  chartAriaDelta: {
    it: 'Barre della norma del segnale d’errore δ per ognuno dei {L} strati, in scala logaritmica, con {act}. Strato 1: {first}. Strato {L}: {last}. Rapporto {r}.',
    en: 'Bars of the norm of the error signal δ for each of the {L} layers, on a log scale, with {act}. Layer 1: {first}. Layer {L}: {last}. Ratio {r}.',
  },
  legendRaw: { it: 'Norma di uno strato (o totale) prima del clipping', en: 'Norm of one layer (or total) before clipping' },
  legendClipped: { it: 'Stessa norma dopo il clipping', en: 'The same norm after clipping' },
  legendTau: { it: 'Soglia τ sulla norma totale', en: 'Threshold τ on the total norm' },
  howToRead: {
    it: 'Ogni barra è la norma del gradiente di uno strato, dall’ingresso (sinistra) all’uscita (destra); l’asse verticale è logaritmico, quindi ogni linea della griglia è un fattore 10 in più o in meno e barre alla stessa altezza significano gradienti dello stesso ordine di grandezza. La backpropagation parte dall’ultimo strato: se le barre scendono verso sinistra il gradiente svanisce, se salgono esplode. Le due barre a destra sono la norma totale prima e dopo il clipping; la linea tratteggiata è la soglia τ. Il clipping moltiplica tutti gli strati per lo stesso fattore, quindi non cambia il profilo delle barre ma ne abbassa il livello. Con il pulsante “Segnale δ” le barre mostrano invece la norma del segnale d’errore che attraversa la rete all’indietro.',
    en: 'Each bar is the gradient norm of one layer, from the input (left) to the output (right); the vertical axis is logarithmic, so each gridline is a factor of 10 up or down and bars at the same height mean gradients of the same order of magnitude. Backpropagation starts at the last layer: bars falling toward the left mean the gradient vanishes, bars rising toward the left mean it explodes. The two bars on the right are the total norm before and after clipping; the dashed line is the threshold τ. Clipping multiplies every layer by the same factor, so it does not change the profile of the bars, only their level. With the “Signal δ” button the bars show the norm of the error signal travelling backward through the network instead.',
  },
  fixedBatch: {
    it: 'Rete con {n} neuroni per strato, senza bias, su un lotto fisso di {b} esempi (seme {s}). I gradienti sono calcolati con la vera backpropagation, nel tuo browser.',
    en: 'A network with {n} neurons per layer, no biases, on a fixed batch of {b} examples (seed {s}). The gradients come from real backpropagation, running in your browser.',
  },
  regime: {
    vanishing: {
      label: { it: 'Gradienti che svaniscono', en: 'Vanishing gradients' },
      hint: {
        it: 'Il segnale che arriva allo strato 1 è molto più piccolo di quello dell’ultimo strato (r = {r}, rδ = {rd}): i primi strati quasi non imparano.',
        en: 'The signal reaching layer 1 is far smaller than the one at the last layer (r = {r}, rδ = {rd}): the first layers barely learn.',
      },
    },
    balanced: {
      label: { it: 'Gradienti equilibrati', en: 'Balanced gradients' },
      hint: {
        it: 'Le norme restano entro due ordini di grandezza lungo la rete, tra le soglie 0.01 e 100 (r = {r}, rδ = {rd}).',
        en: 'The norms stay within two orders of magnitude along the network, between the thresholds 0.01 and 100 (r = {r}, rδ = {rd}).',
      },
    },
    exploding: {
      label: { it: 'Gradienti che esplodono', en: 'Exploding gradients' },
      hint: {
        it: 'Il segnale cresce in modo smisurato, o all’indietro lungo la rete o nel valore assoluto (r = {r}, rδ = {rd}, ‖g‖ = {total}): un solo passo può distruggere i pesi.',
        en: 'The signal grows out of proportion, either backward along the network or in absolute value (r = {r}, rδ = {rd}, ‖g‖ = {total}): a single step can wreck the weights.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,
  clippedNote: {
    it: 'Clipping in azione: tutti i gradienti sono moltiplicati per {f}, la norma totale scende da {before} a {after}.',
    en: 'Clipping at work: every gradient is multiplied by {f}, and the total norm falls from {before} to {after}.',
  },
  clipIdleNote: {
    it: 'Clipping attivo ma non necessario: la norma totale {total} è sotto la soglia.',
    en: 'Clipping is on but not needed: the total norm {total} is below the threshold.',
  },
} as const;
