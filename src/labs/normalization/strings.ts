import type { Lang, LangText } from '../../i18n';
import type { Mode, NormKind, StatusKind } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // Controls
  controlsTitle: { it: 'Parametri', en: 'Controls' },
  normLabel: { it: 'Normalizzazione', en: 'Normalization' },
  norm: {
    batch: { it: 'BatchNorm', en: 'BatchNorm' },
    layer: { it: 'LayerNorm', en: 'LayerNorm' },
    rms: { it: 'RMSNorm', en: 'RMSNorm' },
  } satisfies Record<NormKind, LangText>,
  modeLabel: { it: 'Modalità', en: 'Mode' },
  mode: {
    train: { it: 'Addestramento', en: 'Training' },
    infer: { it: 'Inferenza', en: 'Inference' },
  } satisfies Record<Mode, LangText>,
  modeNoEffect: {
    it: 'LayerNorm e RMSNorm non tengono statistiche correnti: addestramento e inferenza danno lo stesso risultato.',
    en: 'LayerNorm and RMSNorm keep no running statistics: training and inference give the same result.',
  },
  batchSize: { it: 'Righe del mini-batch B', en: 'Mini-batch rows B' },
  batchSizePreview: { it: 'Righe del mini-batch B', en: 'Mini-batch rows B' },
  gamma: { it: 'Scala γ', en: 'Scale γ' },
  beta: { it: 'Spostamento β', en: 'Shift β' },
  alpha: { it: 'Peso del nuovo batch α', en: 'Weight of the new batch α' },
  rmsNoBeta: {
    it: 'La RMSNorm ha solo la scala γ, niente spostamento β.',
    en: 'RMSNorm has only the scale γ, no shift β.',
  },

  // Mini-batch stream
  streamTitle: { it: 'Flusso di mini-batch', en: 'Mini-batch stream' },
  streamInfo: {
    it: 'Mini-batch numero {k} · {B} {unit} · statistiche correnti aggiornate {k} volte',
    en: 'Mini-batch number {k} · {B} {unit} · running statistics updated {k} times',
  },
  streamInfoInfer: {
    it: 'Passi di addestramento: {k} · statistiche correnti aggiornate {k} volte · inferenza su {B} {unit}',
    en: 'Training steps: {k} · running statistics updated {k} times · inference on {B} {unit}',
  },
  streamInfoRows: {
    it: 'Mini-batch numero {k} · {B} {unit}',
    en: 'Mini-batch number {k} · {B} {unit}',
  },
  rowOne: { it: 'riga', en: 'row' },
  rowMany: { it: 'righe', en: 'rows' },
  exampleOne: { it: 'esempio', en: 'example' },
  exampleMany: { it: 'esempi', en: 'examples' },
  nextBatch: { it: 'Prossimo mini-batch', en: 'Next mini-batch' },
  tenBatches: { it: '+10 mini-batch', en: '+10 mini-batches' },
  resetStream: { it: 'Azzera il flusso', en: 'Reset the stream' },
  streamEnd: { it: 'Limite di {n} passi raggiunto.', en: 'Limit of {n} steps reached.' },

  // Matrices and chart
  matricesTitle: { it: 'Matrici', en: 'Matrices' },
  matrixIn: { it: 'Ingresso x', en: 'Input x' },
  matrixOut: { it: 'Uscita y', en: 'Output y' },
  matrixHint: {
    it: 'Righe = esempi del batch, colonne = feature. Clicca l’intestazione {what} per evidenziare il gruppo che condivide media e varianza.',
    en: 'Rows = examples of the batch, columns = features. Click a {what} header to highlight the group that shares one mean and variance.',
  },
  whatColumn: { it: 'di colonna', en: 'column' },
  whatRow: { it: 'di riga', en: 'row' },
  matrixAria: {
    it: 'Matrice {name} con {B} righe e 6 colonne. Gruppo evidenziato: {group}.',
    en: '{name} matrix with {B} rows and 6 columns. Highlighted group: {group}.',
  },
  pickColumn: { it: 'Evidenzia la feature {j}', en: 'Highlight feature {j}' },
  pickRow: { it: 'Evidenzia l’esempio {i}', en: 'Highlight example {i}' },
  corner: { it: 'i \\ j', en: 'i \\ j' },
  dotsTitle: { it: 'Distribuzioni prima e dopo', en: 'Distributions before and after' },
  panelBefore: { it: 'Prima (ingresso)', en: 'Before (input)' },
  panelAfter: { it: 'Dopo (uscita)', en: 'After (output)' },
  stripsColumn: { it: 'una striscia per feature', en: 'one strip per feature' },
  stripsRow: { it: 'una striscia per esempio', en: 'one strip per example' },
  stripsNoteColumn: {
    it: 'Ogni striscia è una feature (una colonna) e ogni punto un esempio del batch; il numero a sinistra è l’indice j.',
    en: 'Each strip is a feature (a column) and each dot an example of the batch; the number on the left is the index j.',
  },
  stripsNoteRow: {
    it: 'Ogni striscia è un esempio (una riga) e ogni punto una sua feature; il numero a sinistra è l’indice i.',
    en: 'Each strip is an example (a row) and each dot one of its features; the number on the left is the index i.',
  },
  dotsAria: {
    it: 'Punti per gruppo prima e dopo la {norm}, {strips}. Gruppo evidenziato: {group}: media {m0} e deviazione standard {s0} prima, media {m1} e deviazione standard {s1} dopo.',
    en: 'Dots per group before and after {norm}, {strips}. Highlighted group: {group}: mean {m0} and standard deviation {s0} before, mean {m1} and standard deviation {s1} after.',
  },
  dotsAriaPreview: {
    it: 'Valori di sei feature prima e dopo la BatchNorm con B = {B}: ogni riga è una feature, ogni punto un esempio del batch. Dopo la normalizzazione le sei righe hanno la stessa media e la stessa dispersione.',
    en: 'Values of six features before and after BatchNorm with B = {B}: each strip is a feature, each dot an example of the batch. After normalization the six strips have the same mean and spread.',
  },
  groupFeature: { it: 'feature {j}', en: 'feature {j}' },
  groupExample: { it: 'esempio {i}', en: 'example {i}' },

  // Running statistics
  runningTitle: { it: 'Statistiche correnti', en: 'Running statistics' },
  traceMean: { it: 'Media della feature {j}', en: 'Mean of feature {j}' },
  traceVar: { it: 'Varianza della feature {j}', en: 'Variance of feature {j}' },
  traceX: { it: 'passo', en: 'step' },
  traceAria: {
    it: '{what}: stima corrente {run}, valore vero {truth}, dopo {k} passi.',
    en: '{what}: running estimate {run}, true value {truth}, after {k} steps.',
  },
  traceNone: {
    it: 'LayerNorm e RMSNorm non hanno statistiche correnti da stimare: usano sempre quelle della riga.',
    en: 'LayerNorm and RMSNorm have no running statistics to estimate: they always use the row’s own.',
  },

  // Readout
  readoutTitle: { it: 'Gruppo evidenziato', en: 'Highlighted group' },
  readoutGroup: { it: 'gruppo', en: 'group' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // Preview
  previewHint: {
    it: 'Muovi B: con B = 1 ogni valore diventa 0, con B = 2 ogni coppia finisce a −1 e +1; con B più grande le sei feature hanno comunque media 0 e deviazione standard 1, ma i punti conservano la loro disposizione.',
    en: 'Move B: with B = 1 every value becomes 0, with B = 2 every pair ends at −1 and +1; with a larger B the six features still have mean 0 and standard deviation 1, but the dots keep their arrangement.',
  },

  // Legend
  legendHighlight: { it: 'Gruppo evidenziato', en: 'Highlighted group' },
  legendOther: { it: 'Altri gruppi', en: 'Other groups' },
  legendMean: { it: 'Media del gruppo', en: 'Group mean' },
  legendPositive: { it: 'Valore positivo (più scuro = più grande)', en: 'Positive value (darker = larger)' },
  legendNegative: { it: 'Valore negativo (più scuro = più grande in modulo)', en: 'Negative value (darker = larger in size)' },
  legendOutline: { it: 'Contorno: gruppo evidenziato', en: 'Outline: highlighted group' },
  legendRun: { it: 'Stima corrente', en: 'Running estimate' },
  legendBatch: { it: 'Valore del batch', en: 'Batch value' },
  legendTrue: { it: 'Valore vero', en: 'True value' },
  howToRead: {
    it: 'Le due matrici hanno una riga per esempio e una colonna per feature; i colori vanno dall’arancione (negativo) al blu (positivo). Il contorno spesso marca il gruppo di valori che condivide una sola media e una sola varianza: una colonna per la BatchNorm, una riga per LayerNorm e RMSNorm. Nel grafico sotto ogni striscia è un gruppo: i punti sono i suoi valori, il trattino verticale la media e la barra la media ± una deviazione standard. Prima le strisce sono sparse a scale diverse; dopo una normalizzazione riuscita sono tutte centrate su β e larghe circa γ. I due grafici in fondo mostrano, passo dopo passo, come le medie e le varianze correnti inseguono il valore vero.',
    en: 'The two matrices have one row per example and one column per feature; colors go from orange (negative) to blue (positive). The thick outline marks the group of values that shares a single mean and a single variance: a column for BatchNorm, a row for LayerNorm and RMSNorm. In the chart below each strip is a group: the dots are its values, the vertical tick is the mean and the bar is the mean ± one standard deviation. Before, the strips are spread at different scales; after a successful normalization they are all centered on β and about γ wide. The two charts at the bottom show, step by step, how the running means and variances chase the true value.',
  },

  // Status
  status: {
    perExample: {
      label: { it: 'Statistiche della riga', en: 'Row statistics' },
      hint: {
        it: 'Le statistiche si calcolano dentro la riga (la RMSNorm usa solo la scala, senza togliere la media): il risultato di un esempio non dipende dagli altri esempi, da B né dalla modalità.',
        en: 'The statistics are computed inside the row (RMSNorm uses only the scale and does not subtract the mean): an example’s result does not depend on the other examples, on B or on the mode.',
      },
    },
    batchStats: {
      label: { it: 'Statistiche del batch', en: 'Batch statistics' },
      hint: {
        it: 'Ogni colonna usa media e varianza del proprio batch: l’uscita ha media β e deviazione standard γ (a meno di ε).',
        en: 'Each column uses the mean and variance of its own batch: the output has mean β and standard deviation γ (up to ε).',
      },
    },
    pair: {
      label: { it: 'Con B = 2 resta solo il segno', en: 'With B = 2 only the sign is left' },
      hint: {
        it: 'Le due righe finiscono sempre a β − γ e β + γ: la normalizzazione cancella quanto erano distanti.',
        en: 'The two rows always end at β − γ and β + γ: normalization erases how far apart they were.',
      },
    },
    single: {
      label: { it: 'Con B = 1 non resta nulla', en: 'With B = 1 nothing is left' },
      hint: {
        it: 'La varianza di un solo valore è 0: x̂ = 0 e ogni uscita vale β. Un BatchNorm1d di PyTorch in addestramento rifiuta questo caso con un errore.',
        en: 'The variance of a single value is 0: x̂ = 0 and every output equals β. PyTorch’s BatchNorm1d in training rejects this case with an error.',
      },
    },
    runningOk: {
      label: { it: 'Statistiche correnti pronte', en: 'Running statistics ready' },
      hint: {
        it: 'In inferenza l’uscita non dipende dal batch: usa le medie e le varianze stimate in addestramento. Scostamento massimo dall’ideale: {e}.',
        en: 'At inference the output does not depend on the batch: it uses the means and variances estimated during training. Largest gap from the ideal: {e}.',
      },
    },
    stale: {
      label: { it: 'Statistiche correnti non pronte', en: 'Running statistics not ready' },
      hint: {
        it: 'Le stime non hanno ancora raggiunto i valori veri: in inferenza l’uscita è sbagliata (scostamento massimo {e}). Fai altri passi di addestramento.',
        en: 'The estimates have not reached the true values yet: at inference the output is wrong (largest gap {e}). Take more training steps.',
      },
    },
  } satisfies Record<StatusKind, { label: LangText; hint: LangText }>,
};
