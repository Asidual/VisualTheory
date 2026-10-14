import type { Lang, LangText } from '../../i18n';
import type { ClassId, ImageId, KernelId, PoolMode, StageId } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Integers with a group separator from five digits up (non-breaking space in Italian, comma in English). */
export function formatInt(value: number, lang: Lang): string {
  const digits = String(Math.round(value));
  if (digits.length < 5) return digits;
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'it' ? ' ' : ',');
}

export const strings = {
  // ---- Maps -----------------------------------------------------------------------------------
  stageTitle: {
    input: { it: 'Immagine (16 × 16)', en: 'Image (16 × 16)' },
    conv: { it: 'Convoluzione', en: 'Convolution' },
    relu: { it: 'ReLU', en: 'ReLU' },
    pool: { it: 'Pooling', en: 'Pooling' },
    flatten: { it: 'Appiattimento', en: 'Flatten' },
    fc: { it: 'Strato completamente connesso', en: 'Fully connected layer' },
  } satisfies Record<StageId, LangText>,
  stageShort: {
    input: { it: 'Ingresso', en: 'Input' },
    conv: { it: 'Convoluzione', en: 'Convolution' },
    relu: { it: 'ReLU', en: 'ReLU' },
    pool: { it: 'Pooling', en: 'Pooling' },
    flatten: { it: 'Appiattimento', en: 'Flatten' },
    fc: { it: 'Completamente connesso', en: 'Fully connected' },
  } satisfies Record<StageId, LangText>,
  range: { it: 'valori da {min} a {max}', en: 'values from {min} to {max}' },
  pending: { it: 'non ancora calcolato', en: 'not computed yet' },
  poolOff: { it: 'pooling spento: la mappa passa invariata', en: 'pooling off: the map passes through unchanged' },
  flattenCaption: { it: '{n} valori, disegnati in righe di 49', en: '{n} values, drawn in rows of 49' },
  pickHint: {
    it: 'Passa il mouse o clicca su una cella della mappa pooled: sulla mappa ReLU si accende la finestra da cui viene. Con la tastiera usa gli slider «Riga» e «Colonna».',
    en: 'Hover or click a cell of the pooled map: the window it comes from lights up on the ReLU map. With the keyboard use the “Row” and “Column” sliders.',
  },
  previewHint: {
    it: 'Scegli il tipo di pooling e guarda come la mappa ReLU 14 × 14 diventa una mappa 7 × 7.',
    en: 'Pick the pooling type and watch the 14 × 14 ReLU map become a 7 × 7 map.',
  },
  inputAria: {
    it: 'Immagine in scala di grigi 16 per 16: {image}. Spostamento: {dx} pixel a destra, {dy} in basso.',
    en: '16 by 16 grayscale image: {image}. Shift: {dx} pixels right, {dy} down.',
  },
  mapAria: {
    it: '{stage}: mappa {side} per {side} del canale «{channel}», valori da {min} a {max}.',
    en: '{stage}: {side} by {side} map of the “{channel}” channel, values from {min} to {max}.',
  },
  pooledAria: {
    it: '{stage}: mappa {side} per {side} del canale «{channel}», valori da {min} a {max}. Cella selezionata: riga {row}, colonna {col}, valore {value}.',
    en: '{stage}: {side} by {side} map of the “{channel}” channel, values from {min} to {max}. Selected cell: row {row}, column {col}, value {value}.',
  },
  flatAria: {
    it: 'Vettore appiattito di {n} valori, disegnato in righe di 49.',
    en: 'Flattened vector of {n} values, drawn in rows of 49.',
  },
  previewAria: {
    it: 'Anteprima: immagine {image}, mappa ReLU 14 per 14 e mappa dopo il pooling.',
    en: 'Preview: image {image}, 14 by 14 ReLU map and the map after pooling.',
  },

  // ---- Names ----------------------------------------------------------------------------------
  image: {
    one: { it: '1', en: '1' },
    plus: { it: 'croce', en: 'cross' },
    slash: { it: 'diagonale', en: 'diagonal' },
    seven: { it: '7', en: '7' },
  } satisfies Record<ImageId, LangText>,
  imageLong: {
    one: { it: 'la cifra 1', en: 'the digit 1' },
    plus: { it: 'una croce +', en: 'a cross +' },
    slash: { it: 'una diagonale /', en: 'a diagonal /' },
    seven: { it: 'la cifra 7', en: 'the digit 7' },
  } satisfies Record<ImageId, LangText>,
  kernelName: {
    vertical: { it: 'bordo verticale', en: 'vertical edge' },
    horizontal: { it: 'bordo orizzontale', en: 'horizontal edge' },
    slash: { it: 'diagonale /', en: 'diagonal /' },
    backslash: { it: 'diagonale \\', en: 'diagonal \\' },
  } satisfies Record<KernelId, LangText>,
  kernelShort: {
    vertical: { it: 'verticale', en: 'vertical' },
    horizontal: { it: 'orizzontale', en: 'horizontal' },
    slash: { it: 'diag. /', en: 'diag. /' },
    backslash: { it: 'diag. \\', en: 'diag. \\' },
  } satisfies Record<KernelId, LangText>,
  className: {
    one: { it: 'tratto verticale', en: 'vertical stroke' },
    plus: { it: 'croce', en: 'cross' },
    slash: { it: 'diagonale', en: 'diagonal' },
  } satisfies Record<ClassId, LangText>,
  poolName: {
    max: { it: 'Massimo', en: 'Max' },
    avg: { it: 'Media', en: 'Average' },
    none: { it: 'Nessuno', en: 'None' },
  } satisfies Record<PoolMode, LangText>,
  poolLabel: { it: 'Pooling', en: 'Pooling' },

  // ---- Controls -------------------------------------------------------------------------------
  controlsTitle: { it: 'Parametri', en: 'Settings' },
  stageSlider: { it: 'Stadio della pipeline', en: 'Pipeline stage' },
  kernelsSlider: { it: 'Numero di kernel', en: 'Number of kernels' },
  dxSlider: { it: 'Spostamento a destra (pixel)', en: 'Shift right (pixels)' },
  dySlider: { it: 'Spostamento in basso (pixel)', en: 'Shift down (pixels)' },
  rowSlider: { it: 'Riga della cella pooled', en: 'Row of the pooled cell' },
  colSlider: { it: 'Colonna della cella pooled', en: 'Column of the pooled cell' },
  imageGroup: { it: 'Immagine', en: 'Image' },
  poolGroup: { it: 'Tipo di pooling', en: 'Pooling type' },
  channelGroup: { it: 'Canale mostrato', en: 'Channel shown' },

  // ---- Status and readout ---------------------------------------------------------------------
  statusTitle: { it: 'Classe prevista', en: 'Predicted class' },
  statusRight: {
    it: 'Giusta: l’immagine è {label}.',
    en: 'Correct: the image is {label}.',
  },
  statusWrong: {
    it: 'Sbagliata: l’immagine è {label}.',
    en: 'Wrong: the image is {label}.',
  },
  statusNone: {
    it: 'Questa immagine non è uno dei tre prototipi: la rete sceglie comunque la classe più vicina.',
    en: 'This image is not one of the three prototypes: the network still picks the closest class.',
  },
  statusValue: { it: '{symbol} ({name}), {pct}%', en: '{symbol} ({name}), {pct}%' },
  readoutTitle: { it: 'Valori allo stadio scelto', en: 'Values at the chosen stage' },
  rShape: { it: String.raw`\text{forma}`, en: String.raw`\text{shape}` },
  rRange: { it: String.raw`\min,\ \max`, en: String.raw`\min,\ \max` },
  rCell: { it: String.raw`P_{ij}`, en: String.raw`P_{ij}` },
  rParams: { it: String.raw`|\boldsymbol{\theta}|`, en: String.raw`|\boldsymbol{\theta}|` },
  rClass: { it: String.raw`\hat{y}`, en: String.raw`\hat{y}` },
  notYet: { it: '—', en: '—' },

  // ---- Window and comparison ------------------------------------------------------------------
  windowTitle: { it: 'Finestra della cella pooled', en: 'Window of the pooled cell' },
  windowCaption: {
    it: 'Cella ({row}, {col}) del canale «{channel}»: la finestra 2 × 2 che parte dalla cella ({r0}, {c0}) della mappa ReLU.',
    en: 'Cell ({row}, {col}) of the “{channel}” channel: the 2 × 2 window starting at cell ({r0}, {c0}) of the ReLU map.',
  },
  windowCaptionNone: {
    it: 'Senza pooling la cella ({row}, {col}) della mappa ReLU passa così com’è.',
    en: 'With no pooling, cell ({row}, {col}) of the ReLU map passes through as it is.',
  },
  windowResult: {
    max: { it: 'massimo = {value}', en: 'max = {value}' },
    avg: { it: 'media = {value}', en: 'average = {value}' },
    none: { it: 'valore = {value}', en: 'value = {value}' },
  } satisfies Record<PoolMode, LangText>,
  compareTitle: { it: 'Confronto con l’immagine non spostata', en: 'Comparison with the unshifted image' },
  compareMap: {
    it: 'Valori invariati prima del pooling (mappa ReLU): {same} su {active}',
    en: 'Values unchanged before pooling (ReLU map): {same} of {active}',
  },
  comparePool: {
    it: 'Valori invariati dopo il pooling: {same} su {active}',
    en: 'Values unchanged after pooling: {same} of {active}',
  },
  compareNoShift: {
    it: 'Imposta uno spostamento maggiore di 0 per confrontare le mappe.',
    en: 'Set a shift larger than 0 to compare the maps.',
  },
  compareClass: {
    it: 'Classe senza spostamento: {base}. Probabilità di {base} dopo lo spostamento: {pct}%.',
    en: 'Class without the shift: {base}. Probability of {base} after the shift: {pct}%.',
  },

  // ---- Parameters -----------------------------------------------------------------------------
  paramsTitle: { it: 'Forme e parametri', en: 'Shapes and parameters' },
  colLayer: { it: 'Stadio', en: 'Stage' },
  colShape: { it: 'Forma', en: 'Shape' },
  colParams: { it: 'Parametri', en: 'Parameters' },
  total: { it: 'Totale', en: 'Total' },
  paramsNote: {
    it: 'Convoluzione: kernel · (9 + 1). Strato finale: classi · (ingressi + 1). ReLU, pooling e appiattimento non hanno parametri.',
    en: 'Convolution: kernels · (9 + 1). Final layer: classes · (inputs + 1). ReLU, pooling and flatten have no parameters.',
  },
  shareTitle: { it: 'Dove stanno i parametri', en: 'Where the parameters live' },
  shareOwn: { it: 'Rete di questo laboratorio', en: 'This lab’s network' },
  shareLenet: { it: 'LeNet-5', en: 'LeNet-5' },
  shareLine: {
    it: 'convoluzioni {conv}, strato finale {fc}: {pct}% nello strato finale',
    en: 'convolutions {conv}, final layers {fc}: {pct}% in the final layers',
  },
  lenetNote: {
    it: 'LeNet-5 nella variante di d2l.ai: C1 6@5×5 = 156, C3 16@5×5 su 6 canali = 2416, appiattimento 400 → 120 = 48120, 120 → 84 = 10164, 84 → 10 = 850. Il pooling non ha parametri.',
    en: 'LeNet-5 in the d2l.ai variant: C1 6@5×5 = 156, C3 16@5×5 over 6 channels = 2416, flatten 400 → 120 = 48120, 120 → 84 = 10164, 84 → 10 = 850. Pooling has no parameters.',
  },

  // ---- Prompts and legend ---------------------------------------------------------------------
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  honest: {
    it: 'I pesi dello strato finale sono costruiti a mano a partire dai tre prototipi (1, croce, diagonale), non addestrati: servono a spiegare il flusso. La rete addestrata davvero è nella lezione 4.4.',
    en: 'The weights of the final layer are built by hand from the three prototypes (1, cross, diagonal), not trained: they are here to explain the flow. The really trained network is in lesson 4.4.',
  },
  legendWindow: { it: 'Finestra e cella selezionate', en: 'Selected window and cell' },
  legendGray: { it: 'Immagine: nero = 0, bianco = 1', en: 'Image: black = 0, white = 1' },
  legendViridis: { it: 'Mappe: viola scuro = basso, giallo = alto', en: 'Maps: dark purple = low, yellow = high' },
  legendSame: { it: 'Valore invariato dopo lo spostamento', en: 'Value unchanged by the shift' },
  legendChanged: { it: 'Valore cambiato dallo spostamento', en: 'Value changed by the shift' },
  legendPending: { it: 'Stadio non ancora raggiunto', en: 'Stage not reached yet' },
  howToRead: {
    it: 'Da sinistra a destra la pipeline: l’immagine passa per la convoluzione (un kernel fisso per canale), la ReLU azzera i valori negativi, il pooling riassume ogni finestra 2 × 2 con un numero, l’appiattimento mette tutto in fila e lo strato finale dà un punteggio a ciascuna classe. Ogni mappa usa i propri colori: leggi il suo intervallo sotto il titolo. Dopo la ReLU e dopo il pooling la scala è la stessa, quindi il pooling con la media appare più scuro di quello con il massimo. Con uno spostamento, i segni sulle mappe mostrano quali valori sono rimasti uguali e quali no.',
    en: 'The pipeline runs left to right: the image goes through the convolution (one fixed kernel per channel), the ReLU zeroes negative values, pooling summarizes each 2 × 2 window with one number, flatten lines everything up and the final layer gives a score to each class. Each map has its own colors: read its range under the title. After the ReLU and after pooling the scale is the same, so average pooling looks darker than max pooling. With a shift, the marks on the maps show which values stayed the same and which did not.',
  },
} as const;
