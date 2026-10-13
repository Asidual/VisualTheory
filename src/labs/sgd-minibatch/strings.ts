import type { Lang, LangText } from '../../i18n';
import type { Outcome } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  batch: { it: 'Dimensione del batch B', en: 'Batch size B' },
  lr: { it: 'Learning rate η', en: 'Learning rate η' },
  newShuffle: { it: 'Nuovo mescolamento', en: 'New shuffle' },
  shuffleNote: {
    it: 'Mescolamento n. {n}: lo stesso numero dà sempre gli stessi percorsi.',
    en: 'Shuffle no. {n}: the same number always gives the same paths.',
  },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori al passo corrente (percorso del tuo batch)', en: 'Values at the current step (your batch path)' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  previewHint: {
    it: 'Cambia la dimensione del batch B. Linea spessa: batch intero; linea arancione: il tuo B; tratteggio: B = 1. Con pochi esempi il percorso trema attorno al minimo.',
    en: 'Change the batch size B. Thick line: full batch; orange line: your B; dashed: B = 1. With few examples the path jitters around the minimum.',
  },
  datasetNote: {
    it: 'Dati sintetici: N = {n} punti vicino alla retta y = {w}·x + {b}, con rumore σ = {sigma}. I parametri sono θ = (w, b).',
    en: 'Synthetic data: N = {n} points near the line y = {w}·x + {b}, with noise σ = {sigma}. The parameters are θ = (w, b).',
  },
  contourAria: {
    it: 'Curve di livello della loss ℒ(w, b) con i percorsi di tre varianti di discesa partite dallo stesso punto: batch intero, mini-batch di {b} esempi e SGD puro con un esempio. Passo {k}: il percorso del mini-batch è in ({w}, {bias}), loss {loss}.',
    en: 'Contour lines of the loss ℒ(w, b) with the paths of three descent variants started from the same point: full batch, a mini-batch of {b} examples and pure SGD with one example. Step {k}: the mini-batch path is at ({w}, {bias}), loss {loss}.',
  },
  lossTitle: { it: 'Loss sull’intero dataset (scala logaritmica)', en: 'Loss on the whole dataset (log scale)' },
  lossAxisY: { it: 'loss ℒ', en: 'loss ℒ' },
  axisGroup: { it: 'Asse orizzontale del grafico della loss', en: 'Horizontal axis of the loss chart' },
  axisIter: { it: 'Per iterazione', en: 'Per iteration' },
  axisEpoch: { it: 'Per epoca', en: 'Per epoch' },
  lossXIter: { it: 'iterazione k (un aggiornamento di θ)', en: 'iteration k (one update of θ)' },
  lossXEpoch: { it: 'epoche (passaggi sull’intero dataset)', en: 'epochs (passes over the whole dataset)' },
  lossAria: {
    it: 'Grafico della loss in scala logaritmica per i tre percorsi, in funzione delle iterazioni o delle epoche.',
    en: 'Log-scale chart of the loss for the three paths, against iterations or epochs.',
  },
  epochHint: {
    it: 'Per epoca confronti il costo di calcolo: in un’epoca ogni variante legge tutti gli N esempi, ma fa un numero diverso di aggiornamenti.',
    en: 'Per epoch you compare the computing cost: in one epoch every variant reads all N examples, but makes a different number of updates.',
  },
  dataTitle: { it: 'I dati e le rette dei tre percorsi', en: 'The data and the lines of the three paths' },
  dataAria: {
    it: 'Nuvola dei {n} punti dati con la retta ottima e le rette correnti dei tre percorsi. Nel passo {k} la retta del mini-batch ha pendenza {w} e intercetta {bias}.',
    en: 'Scatter of the {n} data points with the optimal line and the current lines of the three paths. At step {k} the mini-batch line has slope {w} and intercept {bias}.',
  },
  legendFull: { it: 'Batch intero (B = N): gradiente esatto', en: 'Full batch (B = N): exact gradient' },
  legendMini: { it: 'Il tuo mini-batch (B = {b})', en: 'Your mini-batch (B = {b})' },
  legendSingle: { it: 'SGD puro (B = 1)', en: 'Pure SGD (B = 1)' },
  legendStart: { it: 'Punto di partenza', en: 'Starting point' },
  legendEnd: { it: 'Punto attuale del tuo mini-batch', en: 'Current point of your mini-batch' },
  legendMin: { it: 'Minimo ℒ*', en: 'Minimum ℒ*' },
  legendData: { it: 'Un esempio (x, y)', en: 'One example (x, y)' },
  legendOptimum: { it: 'Retta ottima', en: 'Optimal line' },
  howToRead: {
    it: 'Il grafico grande mostra la loss ℒ(w, b) come curve di livello (viola = bassa, giallo = alta): i cerchi sono centrati sul minimo. Tre percorsi partono dallo stesso punto con lo stesso η: il batch intero scende dritto perché usa il gradiente esatto; il mini-batch e l’SGD puro usano un gradiente stimato su pochi esempi, quindi fanno passi in direzioni leggermente sbagliate e, vicino al minimo, non si fermano: ci girano attorno. Più piccolo è B, più largo è il giro. Il grafico sotto riporta la loss sull’intero dataset: la linea tratteggiata è il minimo ℒ* che nessun percorso può battere; con "Per epoca" confronti le varianti a parità di calcolo.',
    en: 'The big chart shows the loss ℒ(w, b) as contour lines (purple = low, yellow = high): the circles are centred on the minimum. Three paths start from the same point with the same η: full batch goes straight down because it uses the exact gradient; the mini-batch and pure SGD use a gradient estimated on a few examples, so they step in slightly wrong directions and, near the minimum, never stop: they circle around it. The smaller B, the wider the circle. The chart below plots the loss on the whole dataset: the dashed line is the minimum ℒ* that no path can beat; with "Per epoch" you compare the variants at equal computing cost.',
  },
  readoutFloor: { it: 'livello di rumore previsto', en: 'predicted noise level' },
  noiseNone: { it: '—', en: '—' },
  othersLine: {
    it: 'Batch intero: {full}. SGD puro (B = 1): {single}.',
    en: 'Full batch: {full}. Pure SGD (B = 1): {single}.',
  },
  outcome: {
    converged: {
      label: { it: 'Convergenza', en: 'Converged' },
      hint: {
        it: 'Il tuo mini-batch si è assestato sul minimo: lo scarto medio ℒ − ℒ* alla fine è {gap}.',
        en: 'Your mini-batch settled at the minimum: the average gap ℒ − ℒ* at the end is {gap}.',
      },
    },
    noisy: {
      label: { it: 'Rumore residuo', en: 'Residual noise' },
      hint: {
        it: 'Il percorso non si ferma: gira attorno al minimo con ℒ − ℒ* ≈ {gap} (la teoria stima {pred}). Per stringere il giro riduci η o aumenta B.',
        en: 'The path does not stop: it circles around the minimum with ℒ − ℒ* ≈ {gap} (the theory estimates {pred}). To tighten the circle, lower η or raise B.',
      },
    },
    slow: {
      label: { it: 'Troppo lento', en: 'Too slow' },
      hint: {
        it: 'Dopo tutte le iterazioni la loss sta ancora scendendo: aumenta η o il numero di aggiornamenti per epoca (riduci B).',
        en: 'After all the iterations the loss is still going down: raise η or the number of updates per epoch (lower B).',
      },
    },
    diverged: {
      label: { it: 'Divergenza', en: 'Diverged' },
      hint: {
        it: 'La loss è esplosa dopo {n} iterazioni: con questo B il rumore del gradiente, moltiplicato per η, spinge il punto sempre più lontano.',
        en: 'The loss blew up after {n} iterations: with this B the gradient noise, multiplied by η, pushes the point ever farther away.',
      },
    },
  } satisfies Record<Outcome, { label: LangText; hint: LangText }>,
  outcomeShort: {
    converged: { it: 'converge', en: 'converges' },
    noisy: { it: 'gira attorno al minimo', en: 'circles around the minimum' },
    slow: { it: 'è ancora in discesa', en: 'is still descending' },
    diverged: { it: 'diverge', en: 'diverges' },
  } satisfies Record<Outcome, LangText>,
} as const;
