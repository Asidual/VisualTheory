import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Names of the six classes of the CLIP scenario (short, so that they fit in the heat map and the bars). */
export const classNames: Record<Lang, readonly string[]> = {
  it: ['gatto', 'cane', 'pesce', 'orso', 'lupo', 'topo'],
  en: ['cat', 'dog', 'fish', 'bear', 'wolf', 'mouse'],
};

/** The prompt template: "a photo of a {class}". */
export const promptTemplate: LangText = { it: 'una foto di un {class}', en: 'a photo of a {class}' };

export const strings = {
  // titles (rendered in capitals: no Greek letters or single-letter symbols here)
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori misurati', en: 'Measured values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  circleTitle: { it: 'La circonferenza unitaria', en: 'The unit circle' },
  matrixTitle: { it: 'Matrice delle somiglianze (righe: àncore, colonne: positivi)', en: 'Similarity matrix (rows: anchors, columns: positives)' },
  matrixTitleClip: { it: 'Somiglianze dell’ultimo batch (righe: immagini, colonne: didascalie)', en: 'Similarities of the last batch (rows: images, columns: captions)' },
  barsTitle: { it: 'Softmax della riga {row}', en: 'Softmax of row {row}' },
  curvesTitle: { it: 'Durante l’addestramento', en: 'During training' },
  zeroShotTitle: { it: 'Classificazione zero-shot', en: 'Zero-shot classification' },

  // ---- easy -----------------------------------------------------------------------------------
  tau: { it: 'Temperatura τ', en: 'Temperature τ' },
  row: { it: 'Àncora in esame (item)', en: 'Anchor under study (item)' },
  anchorDeg: { it: 'Angolo dell’àncora (gradi)', en: 'Angle of the anchor (degrees)' },
  positiveDeg: { it: 'Angolo del suo positivo (gradi)', en: 'Angle of its positive (degrees)' },
  cosine: { it: 'coseno', en: 'cosine' },
  pickHint: {
    it: 'Tocca una riga della matrice per sceglierla, oppure usa il cursore «Àncora in esame».',
    en: 'Tap a row of the matrix to pick it, or use the “Anchor under study” slider.',
  },
  positiveBar: { it: 'p{j} (+)', en: 'p{j} (+)' },
  negativeBar: { it: 'p{j} (−)', en: 'p{j} (−)' },
  statusHand: {
    it: 'Àncora {i}, τ = {tau}: il positivo prende il {p} % della probabilità e la loss vale {loss} (livello del caso ln 6 = 1.79).',
    en: 'Anchor {i}, τ = {tau}: the positive gets {p} % of the probability and the loss is {loss} (chance level ln 6 = 1.79).',
  },
  handAria: {
    it: 'Sei àncore e sei positivi sulla circonferenza. Àncora {i} a {a}°, suo positivo a {b}°. Con τ = {tau} il positivo prende il {p} % e la loss vale {loss}.',
    en: 'Six anchors and six positives on the circle. Anchor {i} at {a}°, its positive at {b}°. With τ = {tau} the positive gets {p} % and the loss is {loss}.',
  },
  matrixAria: {
    it: 'Matrice 6 per 6 delle somiglianze coseno tra le àncore (righe) e i positivi (colonne). La diagonale contiene le coppie giuste. Riga {i} selezionata.',
    en: '6 by 6 matrix of the cosine similarities between the anchors (rows) and the positives (columns). The diagonal holds the right pairs. Row {i} selected.',
  },
  barsAria: {
    it: 'Probabilità softmax della riga {i}: {list}.',
    en: 'Softmax probabilities of row {i}: {list}.',
  },

  // ---- medium ---------------------------------------------------------------------------------
  batch: { it: 'Coppie per passo N', en: 'Pairs per step N' },
  batchValue: { it: 'N = {n}', en: 'N = {n}' },
  noNegatives: { it: 'Senza negativi (solo allineamento)', en: 'No negatives (alignment only)' },
  className: { it: 'Classe {k}', en: 'Class {k}' },
  simclrAria: {
    it: 'Passo {k}: {n} punti sulla circonferenza, colorati per classe nascosta. Allineamento {align}, uniformità {unif}, accuratezza 5-NN {acc} %.',
    en: 'Step {k}: {n} points on the circle, colored by hidden class. Alignment {align}, uniformity {unif}, 5-NN accuracy {acc} %.',
  },
  curvesAria: {
    it: 'Accuratezza 5-NN, allineamento e uniformità in funzione del passo di addestramento.',
    en: '5-NN accuracy, alignment and uniformity against the training step.',
  },
  curvesX: { it: 'passo', en: 'step' },
  curvesY: { it: 'valore', en: 'value' },
  uniformRef: {
    it: 'Uniformità di riferimento (punti uniformi sulla circonferenza): −1.57. Tutti i punti nello stesso posto: 0.',
    en: 'Reference uniformity (points evenly spread on the circle): −1.57. All points at the same place: 0.',
  },
  seriesAcc: { it: 'Accuratezza 5-NN', en: '5-NN accuracy' },
  seriesAlign: { it: 'Allineamento', en: 'Alignment' },
  seriesUnif: { it: 'Uniformità', en: 'Uniformity' },
  regime: {
    start: {
      it: ['Encoder non addestrato', 'Premi Avvia: le due viste di ogni punto si avvicineranno e i punti diversi si allontaneranno.'],
      en: ['Untrained encoder', 'Press Play: the two views of each point will move together and different points will move apart.'],
    },
    spread: {
      it: ['Punti ben distribuiti', 'Uniformità vicina a −1.57 (circonferenza uniforme) e classi che si separano.'],
      en: ['Well-spread points', 'Uniformity close to −1.57 (uniform circle) and classes pulling apart.'],
    },
    clumped: {
      it: ['Punti ammassati', 'Allineamento basso ma uniformità lontana da −1.57: i punti occupano solo un arco della circonferenza.'],
      en: ['Bunched-up points', 'Low alignment but uniformity far from −1.57: the points fill only an arc of the circle.'],
    },
    collapsed: {
      it: ['Collasso', 'Quasi tutti i punti sono nello stesso punto: uniformità vicina a 0, classi mescolate.'],
      en: ['Collapse', 'Almost all points sit at the same place: uniformity close to 0, classes mixed.'],
    },
  },

  // ---- hard -----------------------------------------------------------------------------------
  testImage: { it: 'Immagine di prova', en: 'Test image' },
  testImageValue: { it: 'immagine {k}', en: 'image {k}' },
  promptLine: { it: 'Prompt: «{prompt}»', en: 'Prompt: “{prompt}”' },
  clipAria: {
    it: 'Passo {k}: {n} immagini di prova sulla circonferenza, colorate per classe, e i sei prompt come rombi. Accuratezza zero-shot {acc} %, loss simmetrica {loss}.',
    en: 'Step {k}: {n} test images on the circle, colored by class, and the six prompts as diamonds. Zero-shot accuracy {acc} %, symmetric loss {loss}.',
  },
  clipMatrixAria: {
    it: 'Matrice 6 per 6 delle somiglianze coseno del batch: immagini nelle righe, didascalie nelle colonne, la diagonale sono le coppie vere.',
    en: '6 by 6 matrix of the batch cosine similarities: images in the rows, captions in the columns, the diagonal holds the true pairs.',
  },
  zeroAria: {
    it: 'Probabilità zero-shot dell’immagine di prova {k} (classe vera: {truth}): {list}.',
    en: 'Zero-shot probabilities of test image {k} (true class: {truth}): {list}.',
  },
  statusClip: {
    it: 'Passo {k}: accuratezza zero-shot {acc} %. Immagine {img}: prevista «{pred}» con probabilità {p} %, classe vera «{truth}».',
    en: 'Step {k}: zero-shot accuracy {acc} %. Image {img}: predicted “{pred}” with probability {p} %, true class “{truth}”.',
  },
  statusClipStart: {
    it: 'Encoder casuali: accuratezza zero-shot {acc} % (con 6 classi il caso è circa 17 %). Premi Avvia.',
    en: 'Random encoders: zero-shot accuracy {acc} % (with 6 classes chance is about 17 %). Press Play.',
  },
  promptDot: { it: 'Prompt (rombo)', en: 'Prompt (diamond)' },

  // ---- preview --------------------------------------------------------------------------------
  previewHint: {
    it: 'La linea verde, corta perché il positivo è vicino all’àncora, va al positivo; le linee rosse vanno ai negativi, più spesse dove la softmax dà più probabilità. Abbassa τ.',
    en: 'The green line, short because the positive is close to the anchor, goes to the positive; the red lines go to the negatives, thicker where the softmax gives more probability. Lower τ.',
  },
  previewAria: {
    it: 'Anteprima: l’àncora 1 e i suoi sei candidati sulla circonferenza. Con τ = {tau} il positivo prende il {p} % della probabilità; la loss vale {loss}.',
    en: 'Preview: anchor 1 and its six candidates on the circle. With τ = {tau} the positive gets {p} % of the probability; the loss is {loss}.',
  },

  // ---- legends --------------------------------------------------------------------------------
  legendAnchor: { it: 'Àncora (punto pieno, colore = item)', en: 'Anchor (filled dot, color = item)' },
  legendPositive: { it: 'Positivo (anello, stesso colore)', en: 'Positive (ring, same color)' },
  legendLinkPos: { it: 'Linea verde: coppia positiva', en: 'Green line: positive pair' },
  legendLinkNeg: { it: 'Linee rosse: negativi (spessore = probabilità)', en: 'Red lines: negatives (width = probability)' },
  legendBarPos: { it: 'Barra verde: il positivo', en: 'Green bar: the positive' },
  legendBarNeg: { it: 'Barre rosse: i negativi', en: 'Red bars: the negatives' },
  legendSeriesAcc: { it: 'Linea continua: accuratezza 5-NN', en: 'Solid line: 5-NN accuracy' },
  legendSeriesUnif: { it: 'Linea tratteggiata: uniformità', en: 'Dashed line: uniformity' },
  legendSeriesAlign: { it: 'Linea punteggiata: allineamento', en: 'Dotted line: alignment' },

  howToReadEasy: {
    it: 'Le sei àncore (punti pieni) e i sei positivi (anelli) stanno sulla circonferenza: due punti sono simili se i loro angoli sono vicini. Nella matrice, la cella (riga i, colonna j) è il coseno tra l’àncora i e il positivo j; per l’àncora scelta la riga passa nella softmax con temperatura τ e la barra del positivo (verde) è la probabilità che la loss vuole alzare. Le linee sulla circonferenza uniscono l’àncora scelta a tutti i positivi: spesse dove la probabilità è grande.',
    en: 'The six anchors (filled dots) and the six positives (rings) sit on the circle: two points are similar when their angles are close. In the matrix, cell (row i, column j) is the cosine between anchor i and positive j; for the chosen anchor, its row goes through the softmax with temperature τ and the (green) positive bar is the probability the loss wants to raise. The lines on the circle join the chosen anchor to all positives: thick where the probability is large.',
  },
  howToReadMedium: {
    it: 'Ogni punto è un esempio proiettato sulla circonferenza dall’encoder. Il colore e la forma sono la classe vera, che l’addestramento non usa mai: se i colori si separano, l’encoder ha imparato la struttura da solo. Allineamento: distanza media al quadrato tra le due viste dello stesso punto (più basso è meglio). Uniformità: quanto i punti coprono la circonferenza (più negativa è meglio; −1.57 se perfettamente uniformi, 0 se tutti nello stesso punto). Accuratezza 5-NN: quante volte la maggioranza dei 5 vicini ha la classe giusta.',
    en: 'Each point is an example mapped to the circle by the encoder. Color and shape are the true class, which training never uses: if the colors separate, the encoder has learned the structure by itself. Alignment: mean squared distance between the two views of the same point (lower is better). Uniformity: how well the points cover the circle (more negative is better; −1.57 when perfectly uniform, 0 when all at the same place). 5-NN accuracy: how often the majority of the 5 nearest neighbors has the right class.',
  },
  howToReadHard: {
    it: 'I punti sono 120 immagini di prova nuove, colorate per classe; i rombi sono i sei prompt «una foto di un …» portati sulla stessa circonferenza dall’encoder del testo. Una immagine è classificata come il prompt a lei più vicino. La matrice è l’ultimo batch: righe = immagini, colonne = didascalie, la diagonale sono le coppie vere. Le barre sono la softmax delle somiglianze dell’immagine scelta con i sei prompt, a temperatura τ.',
    en: 'The points are 120 new test images, colored by class; the diamonds are the six prompts “a photo of a …” brought onto the same circle by the text encoder. An image is classified as the prompt closest to it. The matrix is the last batch: rows = images, columns = captions, the diagonal holds the true pairs. The bars are the softmax of the chosen image’s similarities with the six prompts, at temperature τ.',
  },
};
