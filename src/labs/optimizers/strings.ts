import type { Lang, LangText } from '../../i18n';
import type { OptimizerId } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Display names (identical in both languages). */
export const optimizerNames: Record<OptimizerId, string> = {
  sgd: 'SGD',
  momentum: 'Momentum',
  nesterov: 'Nesterov',
  rmsprop: 'RMSProp',
  adam: 'Adam',
};

export const strings = {
  // Controls
  racersTitle: { it: 'Ottimizzatori in gara', en: 'Racers' },
  racersHint: {
    it: 'Spunta quelli da mostrare (ne serve almeno uno).',
    en: 'Tick the ones to show (at least one is needed).',
  },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  lr: { it: 'η di SGD, Momentum, Nesterov', en: 'η of SGD, Momentum, Nesterov' },
  lrAdaptive: { it: 'η di RMSProp e Adam', en: 'η of RMSProp and Adam' },
  beta: { it: 'β di Momentum e Nesterov', en: 'β of Momentum and Nesterov' },
  beta1: { it: 'β₁ di Adam', en: 'Adam’s β₁' },
  beta2: { it: 'β₂ di Adam', en: 'Adam’s β₂' },
  lrNote: {
    it: 'RMSProp e Adam hanno un η proprio: il loro passo vale circa η in unità dei parametri, quello degli altri è η moltiplicato per il gradiente. RMSProp usa il decadimento classico 0.9, e tutti usano ε = 10⁻⁸.',
    en: 'RMSProp and Adam have their own η: their step is about η in parameter units, while the others’ is η times the gradient. RMSProp uses the classic decay 0.9, and all use ε = 10⁻⁸.',
  },
  startTitle: { it: 'Punto di partenza (uguale per tutti)', en: 'Starting point (the same for all)' },
  startX: { it: 'Partenza: x₀', en: 'Start: x₀' },
  startY: { it: 'Partenza: y₀', en: 'Start: y₀' },
  previewBeta: { it: 'Momentum β', en: 'Momentum β' },
  previewHint: {
    it: 'Cinque ottimizzatori partono dallo stesso punto. Cambia β e guarda come cambia la corsa di Momentum e Nesterov.',
    en: 'Five optimizers start from the same point. Change β and watch how the Momentum and Nesterov runs change.',
  },
  pickHint: {
    it: 'Clicca o trascina sul grafico, oppure usa i cursori, per scegliere il punto di partenza di tutti.',
    en: 'Click or drag on the chart, or use the sliders, to choose the starting point for all of them.',
  },
  // Readout and status
  readoutTitle: { it: 'Loss di ognuno al passo corrente', en: 'Each one’s loss at the current step' },
  statusTitle: { it: 'Chi è arrivato per primo', en: 'Who arrived first' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  step: { it: 'passo k', en: 'step k' },
  racing: {
    it: 'In gara',
    en: 'Racing',
  },
  racingHint: {
    it: 'Nessuno ha ancora raggiunto il minimo (ℒ − ℒ* ≤ 10⁻³ e poi ci resta).',
    en: 'Nobody has reached the minimum yet (ℒ − ℒ* ≤ 10⁻³, and stays there).',
  },
  firstOne: { it: 'Primo: {names} (passo {k})', en: 'First: {names} (step {k})' },
  firstTie: { it: 'Primi a pari merito: {names} (passo {k})', en: 'Tied for first: {names} (step {k})' },
  arrivals: { it: 'Arrivi finora: {list}.', en: 'Arrivals so far: {list}.' },
  nobody: { it: 'Nessuno è arrivato', en: 'Nobody arrived' },
  nobodyHint: {
    it: 'Entro {n} passi nessun ottimizzatore ha raggiunto il minimo e ci è rimasto.',
    en: 'Within {n} steps no optimizer reached the minimum and stayed there.',
  },
  diverged: { it: 'Divergenza: {names}', en: 'Diverged: {names}' },
  // Charts
  lossTitle: { it: 'Distanza dalla loss minima, ℒ − ℒ* (scala logaritmica)', en: 'Distance from the minimum loss, ℒ − ℒ* (log scale)' },
  lossAxisX: { it: 'passo k', en: 'step k' },
  lossAxisY: { it: 'ℒ − ℒ*', en: 'ℒ − ℒ*' },
  finishLine: { it: 'Traguardo (10⁻³)', en: 'Finish line (10⁻³)' },
  contourAria: {
    it: 'Curve di livello di f(x, y) = {f} con i percorsi degli ottimizzatori in gara. Passo {k}: {positions}.',
    en: 'Contour lines of f(x, y) = {f} with the paths of the racing optimizers. Step {k}: {positions}.',
  },
  lossAria: {
    it: 'Grafico di ℒ − ℒ* in funzione del passo, in scala logaritmica, una curva per ottimizzatore e una linea orizzontale per il traguardo.',
    en: 'Chart of ℒ − ℒ* against the step, on a logarithmic scale, one curve per optimizer and a horizontal line for the finish line.',
  },
  // Legend
  legendStart: { it: 'Punto di partenza (uguale per tutti)', en: 'Starting point (the same for all)' },
  legendMin: { it: 'Minimo', en: 'Minimum' },
  legendSaddle: { it: 'Punto di sella', en: 'Saddle point' },
  legendFinish: { it: 'Traguardo ℒ − ℒ* = 10⁻³', en: 'Finish line ℒ − ℒ* = 10⁻³' },
  howToRead: {
    it: 'Le linee sono curve di livello di f (viola scuro = valori bassi, giallo = alti): dove sono fitte il terreno è ripido. Ogni ottimizzatore ha un colore, un tratteggio e una forma del marcatore, per riconoscerlo anche senza i colori; il marcatore è la posizione al passo corrente. Il grafico sotto mostra quanto ogni ottimizzatore è lontano dalla loss minima, in scala logaritmica: la linea orizzontale tratteggiata è il traguardo. Vince chi la attraversa per primo e non risale più. Nella lista della loss, ✓ indica chi è arrivato e ✕ chi è divergente.',
    en: 'The lines are contour lines of f (dark purple = low values, yellow = high): where they are packed together the terrain is steep. Each optimizer has a color, a dash pattern and a marker shape, so you can tell them apart without color; the marker is the position at the current step. The chart below shows how far each optimizer is from the minimum loss, on a log scale: the dashed horizontal line is the finish line. The winner is whoever crosses it first and never climbs back above. In the loss list, ✓ marks the ones that arrived and ✕ the ones that diverged.',
  },
} as const;

export const lossLabel = (id: OptimizerId): string => String.raw`\mathcal{L}_{\text{${optimizerNames[id]}}}`;
