import type { Lang, LangText } from '../../i18n';
import type { Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  histogramRegion: { it: 'Istogramma delle probabilità (scorrevole)', en: 'Probability histogram (scrollable)' },
  temperature: { it: 'Temperatura T', en: 'Temperature T' },
  topK: { it: 'Top-k', en: 'Top-k' },
  topP: { it: 'Top-p', en: 'Top-p' },
  off: { it: 'spento', en: 'off' },
  greedy: { it: 'greedy', en: 'greedy' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  samplingTitle: { it: 'Estrazione con seed fisso', en: 'Seeded sampling' },
  readoutTitle: { it: 'Distribuzione dopo i filtri', en: 'Distribution after the filters' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  histogramTitle: { it: 'Probabilità del token successivo', en: 'Next-token probability' },
  tableTitle: { it: 'Passo per passo', en: 'Step by step' },
  contextLabel: { it: 'Testo letto dal modello', en: 'Text read by the model' },
  previewHint: {
    it: 'Muovi la temperatura: T bassa affila la distribuzione, T alta la appiattisce.',
    en: 'Move the temperature: low T sharpens the distribution, high T flattens it.',
  },
  sample: { it: 'Campiona', en: 'Sample' },
  sample100: { it: 'Campiona ×100', en: 'Sample ×100' },
  resetDraws: { it: 'Azzera estrazioni', en: 'Clear draws' },
  seedNote: { it: 'Seed {seed}: la sequenza di numeri casuali è sempre la stessa.', en: 'Seed {seed}: the random numbers are always the same sequence.' },
  drawsSummary: { it: '{n} estrazioni. I segni arancioni nel grafico sono le frequenze osservate.', en: '{n} draws. The orange ticks in the chart are the observed frequencies.' },
  noDraws: { it: 'Nessuna estrazione ancora: premi «Campiona».', en: 'No draws yet: press “Sample”.' },
  junkMark: { it: '⚠', en: '⚠' },
  tableCaption: {
    it: 'Per ogni token: logit z, probabilità softmax(z/T), somma cumulata (dopo top-k) e probabilità finale.',
    en: 'For each token: logit z, softmax(z/T) probability, cumulative sum (after top-k) and final probability.',
  },
  colToken: { it: 'Token', en: 'Token' },
  colLogit: { it: 'Logit z', en: 'Logit z' },
  colProb: { it: 'p = softmax(z/T)', en: 'p = softmax(z/T)' },
  colCumulative: { it: 'Cumulata', en: 'Cumulative' },
  colFinal: { it: 'Finale', en: 'Final' },
  histogramAria: {
    it: 'Istogramma delle probabilità del token successivo dopo «{prompt}». Token più probabile: {top} con {p}. Sopravvivono {survivors} token su {n}; probabilità di un token senza senso: {risk}.',
    en: 'Histogram of next-token probabilities after “{prompt}”. Most likely token: {top} at {p}. {survivors} of {n} tokens survive; probability of a nonsensical token: {risk}.',
  },
  legendKept: { it: 'Token che sopravvive: probabilità finale', en: 'Surviving token: final probability' },
  legendRemoved: { it: 'Token eliminato dai filtri (✕): probabilità dopo la temperatura', en: 'Token removed by the filters (✕): probability after temperature' },
  legendGhost: { it: 'Contorno tratteggiato: probabilità a T = 1, senza filtri', en: 'Dashed outline: probability at T = 1, no filters' },
  legendDraw: { it: 'Segno arancione: frequenza osservata nelle estrazioni', en: 'Orange tick: observed frequency in the draws' },
  legendJunk: { it: 'Token senza senso in questo contesto', en: 'Token that makes no sense in this context' },
  howToRead: {
    it: 'Ogni riga è un possibile token successivo, ordinato per logit. La barra piena è la probabilità con cui verrebbe estratto dopo temperatura, top-k e top-p (le probabilità dei token rimasti sono rinormalizzate e sommano a 100%); una barra grigia tratteggiata con ✕ è un token escluso. Il contorno tratteggiato mostra la distribuzione originale a T = 1, per confrontare. Premi «Campiona» per estrarre un token con un generatore casuale a seed fisso: con molte estrazioni le frequenze (segni arancioni) si avvicinano alle barre. Il distintivo dice se la scelta è praticamente deterministica, equilibrata o rischiosa (almeno il 10% di probabilità di pescare un token senza senso).',
    en: 'Each row is a possible next token, sorted by logit. The solid bar is the probability with which it would be drawn after temperature, top-k and top-p (the surviving probabilities are renormalised and add up to 100%); a dashed grey bar with ✕ is an excluded token. The dashed outline shows the original distribution at T = 1, for comparison. Press “Sample” to draw a token with a seeded random generator: with many draws the frequencies (orange ticks) approach the bars. The badge says whether the choice is practically deterministic, balanced or risky (at least a 10% chance of drawing a nonsensical token).',
  },
  regime: {
    deterministic: {
      label: { it: 'Quasi deterministico', en: 'Practically deterministic' },
      hint: {
        it: 'Un token ha almeno il 99% della probabilità: ogni estrazione darà quasi sempre lo stesso risultato.',
        en: 'One token has at least 99% of the probability: every draw will almost always give the same result.',
      },
    },
    balanced: {
      label: { it: 'Equilibrato', en: 'Balanced' },
      hint: {
        it: 'Più token plausibili restano in gioco e la probabilità di un token senza senso è sotto il 10%.',
        en: 'Several plausible tokens stay in play and the probability of a nonsensical token is below 10%.',
      },
    },
    risky: {
      label: { it: 'Rischioso', en: 'Risky' },
      hint: {
        it: 'I token senza senso pesano almeno il 10% della probabilità: prima o poi ne verrà pescato uno.',
        en: 'Nonsensical tokens hold at least 10% of the probability: sooner or later one will be drawn.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,
  lastToken: { it: 'ultimo token', en: 'last token' },
  none: { it: '—', en: '—' },
} as const;
