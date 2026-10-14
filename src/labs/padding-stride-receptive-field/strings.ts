import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Which real pixels fall after the last window ("the last row and column", "the last 2 rows and columns"). */
export function lostText(lang: Lang, count: number): string {
  if (lang === 'it') return count === 1 ? 'l’ultima riga e l’ultima colonna' : `le ultime ${count} righe e colonne`;
  return count === 1 ? 'the last row and column' : `the last ${count} rows and columns`;
}

export const strings = {
  // ---- Views ---------------------------------------------------------------------------------------
  viewGroup: { it: 'Che cosa mostrare', en: 'What to show' },
  viewSingle: { it: 'Una convoluzione', en: 'One convolution' },
  viewStack: { it: 'Pila di strati', en: 'Layer stack' },

  // ---- Single convolution: maps --------------------------------------------------------------------
  inputTitle: { it: 'Ingresso con padding ({padded} × {padded})', en: 'Padded input ({padded} × {padded})' },
  outputTitle: { it: 'Uscita ({size} × {size})', en: 'Output ({size} × {size})' },
  outputNone: { it: 'Uscita vuota: nessuna finestra entra.', en: 'Empty output: no window fits.' },
  inputAria: {
    it: 'Ingresso {n} per {n} con un anello di zeri largo {p}, in totale {padded} per {padded}. Il kernel {k} per {k} con dilatazione {d} legge le celle arancioni per produrre l’uscita alla riga {row}, colonna {col}.',
    en: '{n} by {n} input with a ring of zeros {p} wide, {padded} by {padded} in all. The {k} by {k} kernel with dilation {d} reads the orange cells to produce the output at row {row}, column {col}.',
  },
  inputAriaEmpty: {
    it: 'Ingresso {n} per {n} con un anello di zeri largo {p}, in totale {padded} per {padded}. Il kernel efficace {kEff} per {kEff} non entra: nessuna posizione valida.',
    en: '{n} by {n} input with a ring of zeros {p} wide, {padded} by {padded} in all. The effective {kEff} by {kEff} kernel does not fit: no valid position.',
  },
  outputAria: {
    it: 'Uscita {size} per {size}. Celle calcolate: {done} su {total}. Posizione attuale: riga {row}, colonna {col}. Clicca una cella per spostare la finestra.',
    en: '{size} by {size} output. Cells computed: {done} of {total}. Current position: row {row}, column {col}. Click a cell to move the window.',
  },
  outputAriaPreview: {
    it: 'Uscita {size} per {size}: si riempie mentre la finestra avanza di {s} celle per volta.',
    en: '{size} by {size} output: it fills in while the window advances {s} cells at a time.',
  },
  previewAria: {
    it: 'Anteprima: un kernel {k} per {k} scorre su un ingresso {n} per {n} con padding {p} e stride {s}, e produce un’uscita {size} per {size}.',
    en: 'Preview: a {k} by {k} kernel slides over a {n} by {n} input with padding {p} and stride {s}, producing a {size} by {size} output.',
  },
  previewHint: {
    it: 'Cambia lo stride: la finestra salta di s celle e l’uscita si accorcia.',
    en: 'Change the stride: the window jumps s cells and the output gets smaller.',
  },
  pickHint: {
    it: 'Clicca una cella dell’uscita per spostare lì la finestra, oppure usa i pulsanti qui sotto.',
    en: 'Click an output cell to move the window there, or use the buttons below.',
  },
  formulaTitle: { it: 'Formula con i tuoi numeri', en: 'The formula with your numbers' },

  // ---- Single convolution: controls ---------------------------------------------------------------
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  sliderN: { it: 'Dimensione dell’ingresso n', en: 'Input size n' },
  sliderK: { it: 'Dimensione del kernel k', en: 'Kernel size k' },
  sliderP: { it: 'Padding p', en: 'Padding p' },
  sliderS: { it: 'Stride s', en: 'Stride s' },
  sliderD: { it: 'Dilatazione d', en: 'Dilation d' },
  previewStride: { it: 'Stride s', en: 'Stride s' },

  // ---- Single convolution: status ------------------------------------------------------------------
  statusSameLabel: { it: 'Stessa dimensione («same»)', en: 'Same size (“same”)' },
  statusSameHint: {
    it: 'L’uscita è {size} × {size} come l’ingresso. Con s = 1 succede quando p = d(k − 1)/2.',
    en: 'The output is {size} × {size}, like the input. With s = 1 this happens when p = d(k − 1)/2.',
  },
  statusValidLabel: { it: 'Nessun padding («valid»)', en: 'No padding (“valid”)' },
  statusValidHint: {
    it: 'Ogni convoluzione toglie k − 1 = {loss} righe e colonne: {n} → {size}.',
    en: 'Every convolution removes k − 1 = {loss} rows and columns: {n} → {size}.',
  },
  statusOkLabel: { it: 'Dimensione valida', en: 'Valid size' },
  statusOkHint: {
    it: 'Uscita {size} × {size} (ingresso {n} × {n}).',
    en: '{size} × {size} output (input {n} × {n}).',
  },
  statusPadExtra: {
    it: ' L’ultima riga e colonna di zeri non è raggiunta da nessuna finestra: nessun pixel vero va perso.',
    en: ' The last row and column of zeros is reached by no window: no real pixel is lost.',
  },
  statusLostLabel: { it: 'Non entra esatto: pixel ignorati', en: 'Does not fit exactly: pixels ignored' },
  statusLostHint: {
    it: 'Il numeratore della formula ({numerator}) non è multiplo di s = {s}: resta un avanzo di {leftover}, e {lost} di pixel veri restano fuori da ogni finestra. Le librerie arrotondano per difetto senza avvisare.',
    en: 'The numerator of the formula ({numerator}) is not a multiple of s = {s}: a remainder of {leftover} is left, and {lost} of real pixels stay outside every window. Libraries round down without warning.',
  },
  statusEmptyLabel: { it: 'Uscita vuota', en: 'Empty output' },
  statusEmptyHint: {
    it: 'Il kernel efficace è {kEff} × {kEff}, ma l’ingresso con padding è {padded} × {padded}: {padded} − {kEff} = {diff} è negativo. La formula dà {raw}: nessuna posizione valida. Aumenta p o riduci k o d.',
    en: 'The effective kernel is {kEff} × {kEff}, but the padded input is {padded} × {padded}: {padded} − {kEff} = {diff} is negative. The formula gives {raw}: no valid position. Increase p or reduce k or d.',
  },

  // ---- Readouts ------------------------------------------------------------------------------------
  readoutTitle: { it: 'Valori', en: 'Values' },
  readoutUnused: { it: String.raw`\mathrm{scarto}`, en: String.raw`\mathrm{unused}` },
  readoutSeen: { it: String.raw`\mathrm{viste}`, en: String.raw`\mathrm{seen}` },
  readoutHoles: { it: String.raw`\mathrm{buchi}`, en: String.raw`\mathrm{holes}` },

  // ---- Stack ---------------------------------------------------------------------------------------
  stackNote: {
    it: 'Ogni strato usa padding «same» (p = d(k − 1)/2, k dispari). La riga rappresenta una sola dimensione dell’immagine: in 2D il campo è il quadrato r × r.',
    en: 'Every layer uses “same” padding (p = d(k − 1)/2, odd k). The row stands for one image dimension: in 2D the field is the r × r square.',
  },
  stackHint: {
    it: 'Clicca una cella dell’ultima riga (o usa il cursore «Cella di uscita») per vedere da quali celle dipende, strato per strato.',
    en: 'Click a cell in the last row (or use the “Output cell” slider) to see which cells it depends on, layer by layer.',
  },
  rowInput: { it: 'Ingresso · {n} celle', en: 'Input · {n} cells' },
  rowLayer: { it: 'Strato {l} · k {k} · s {s} · d {d} · {n} celle', en: 'Layer {l} · k {k} · s {s} · d {d} · {n} cells' },
  rowInfo: { it: 'r = {r} · salto j = {j} · evidenziate {m}', en: 'r = {r} · jump j = {j} · highlighted {m}' },
  rowInfoInput: { it: 'evidenziate {m}', en: 'highlighted {m}' },
  stackAria: {
    it: 'Pila di {L} strati su una riga di {n} celle. La cella {pick} dell’ultimo strato dipende da {seen} celle dell’ingresso. Campo recettivo r = {r}, salto {j}.',
    en: 'Stack of {L} layers on a row of {n} cells. Cell {pick} of the last layer depends on {seen} input cells. Receptive field r = {r}, jump {j}.',
  },
  stackLayers: { it: 'Numero di strati L', en: 'Number of layers L' },
  stackEditGroup: { it: 'Strato da modificare', en: 'Layer to edit' },
  stackEditLayer: { it: 'Strato {l}', en: 'Layer {l}' },
  stackK: { it: 'Kernel k (strato {l})', en: 'Kernel k (layer {l})' },
  stackS: { it: 'Stride s (strato {l})', en: 'Stride s (layer {l})' },
  stackD: { it: 'Dilatazione d (strato {l})', en: 'Dilation d (layer {l})' },
  stackPick: { it: 'Cella di uscita', en: 'Output cell' },
  stackFullLabel: { it: 'Campo pieno', en: 'Full field' },
  stackFullHint: {
    it: 'Tutte le {span} celle comprese nel campo contribuiscono all’uscita: nessun buco.',
    en: 'All {span} cells inside the field contribute to the output: no holes.',
  },
  stackHolesLabel: { it: 'Buchi (gridding)', en: 'Holes (gridding)' },
  stackHolesHint: {
    it: 'Solo {seen} delle {span} celle comprese nel campo arrivano all’uscita: le altre {holes} restano in mezzo senza essere viste.',
    en: 'Only {seen} of the {span} cells inside the field reach the output: the other {holes} stay in between, unseen.',
  },
  stackClippedLabel: { it: 'Campo tagliato dal bordo', en: 'Field cut by the border' },
  stackClippedHint: {
    it: 'Il campo teorico r = {r} esce dalla riga: da quel lato legge zeri di padding, non pixel veri.',
    en: 'The theoretical field r = {r} sticks out of the row: on that side it reads padding zeros, not real pixels.',
  },

  // ---- Prompts, legend -----------------------------------------------------------------------------
  promptsTitle: { it: 'Prova questo', en: 'Try this' },
  legendPad: { it: 'Padding: zeri aggiunti attorno all’ingresso', en: 'Padding: zeros added around the input' },
  legendReal: { it: 'Pixel veri dell’ingresso', en: 'Real input pixels' },
  legendTap: { it: 'Celle lette dal kernel (distanti d)', en: 'Cells read by the kernel (d apart)' },
  legendLeft: { it: 'Avanzo: oltre l’ultima finestra', en: 'Remainder: beyond the last window' },
  legendDone: { it: 'Uscita già calcolata', en: 'Output already computed' },
  legendNow: { it: 'Uscita della posizione attuale', en: 'Output at the current position' },
  legendEmpty: { it: 'Uscita non ancora calcolata', en: 'Output not computed yet' },
  legendField: { it: 'Celle che influenzano l’uscita scelta', en: 'Cells that influence the chosen output' },
  legendPick: { it: 'Cella di uscita scelta', en: 'Chosen output cell' },
  legendOther: { it: 'Celle che non la influenzano', en: 'Cells that do not influence it' },
  howToReadSingle: {
    it: 'A sinistra l’ingresso con l’anello di zeri (celle tratteggiate); i quadrati arancioni sono le k × k celle che il kernel legge, distanti d, e il contorno arancione è la sua estensione d(k − 1) + 1. Ad ogni passo la finestra avanza di s celle e a destra si riempie una cella dell’uscita. Le celle evidenziate come «avanzo», in fondo, non entrano in nessuna finestra.',
    en: 'On the left the input with its ring of zeros (dashed cells); the orange squares are the k × k cells the kernel reads, d apart, and the orange outline is its extent d(k − 1) + 1. At each step the window advances s cells and one output cell fills in on the right. The cells marked as remainder at the end fall in no window.',
  },
  howToReadStack: {
    it: 'Ogni riga è uno strato: la prima è l’ingresso, le altre sono le uscite degli strati. Le celle sono disegnate sopra i pixel che occupano, quindi dopo uno stride diventano più rade. Le celle arancioni sono quelle che influenzano la cella blu scelta nell’ultima riga: il loro numero nell’ingresso è «viste», la loro estensione è il campo recettivo r.',
    en: 'Each row is a layer: the first is the input, the others are the layer outputs. Cells are drawn above the pixels they sit on, so after a stride they become sparser. The orange cells are the ones that influence the blue cell chosen in the last row: their count in the input is “seen”, their extent is the receptive field r.',
  },
} satisfies Record<string, LangText>;
