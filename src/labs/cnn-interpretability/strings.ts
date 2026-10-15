import type { Lang, LangText } from '../../i18n';
import type { Method } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const methodLabels: Record<Method, LangText> = {
  saliency: { it: 'Gradiente |∂z/∂x|', en: 'Gradient |∂z/∂x|' },
  gradxinput: { it: 'Gradiente × ingresso', en: 'Gradient × input' },
  occlusion: { it: 'Occlusione', en: 'Occlusion' },
  gradcam: { it: 'Grad-CAM', en: 'Grad-CAM' },
  ascent: { it: 'Modello di classe', en: 'Class model' },
};

/** What the map of each method shows, as the title of the panel. */
export const mapTitles: Record<Exclude<Method, 'ascent'>, LangText> = {
  saliency: { it: 'Saliency |∂z/∂x|', en: 'Saliency |∂z/∂x|' },
  gradxinput: { it: 'Gradiente × ingresso', en: 'Gradient × input' },
  occlusion: { it: 'Calo del punteggio', en: 'Score drop' },
  gradcam: { it: 'Grad-CAM', en: 'Grad-CAM' },
};

export const scaleNotes: Record<Exclude<Method, 'ascent'>, LangText> = {
  saliency: { it: 'giallo: |gradiente| massimo', en: 'yellow: largest |gradient|' },
  gradxinput: { it: 'rosso: alza il punteggio · blu: lo abbassa', en: 'red: raises the score · blue: lowers it' },
  occlusion: { it: 'rosso: coprire abbassa il punteggio · blu: lo alza', en: 'red: covering lowers the score · blue: raises it' },
  gradcam: { it: 'giallo: più evidenza (dopo la ReLU)', en: 'yellow: most evidence (after the ReLU)' },
};

export const levelNames: LangText[] = [
  { it: '0 · nessuno', en: '0 · none' },
  { it: '1 · denso', en: '1 · dense' },
  { it: '2 · denso + conv. 2', en: '2 · dense + conv. 2' },
  { it: '3 · tutti e tre', en: '3 · all three' },
];

export const strings = {
  // ---- Titles ---------------------------------------------------------------------------------
  pickTitle: { it: 'Scegli o disegna una cifra', en: 'Pick or draw a digit' },
  methodTitle: { it: 'Metodo', en: 'Method' },
  mapsTitle: { it: 'La mappa sopra la cifra', en: 'The map on top of the digit' },
  controlsTitle: { it: 'Parametri del metodo', en: 'Method parameters' },
  readoutTitle: { it: 'Cosa dice la rete', en: 'What the network says' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  camTitle: { it: 'Grad-CAM passo per passo', en: 'Grad-CAM step by step' },
  ascentTitle: { it: 'La salita del gradiente', en: 'The gradient ascent' },
  curveTitle: { it: 'Probabilità della classe nel tempo', en: 'Probability of the class over time' },
  sanityTitle: { it: 'Controllo di sanità: pesi casuali', en: 'Sanity check: random weights' },
  probTitle: { it: 'Probabilità della rete (softmax)', en: 'Network probabilities (softmax)' },

  // ---- Picking an input -----------------------------------------------------------------------
  samplesClean: { it: 'Cifre pulite del test', en: 'Clean test digits' },
  samplesAmbiguous: { it: 'Cifre ambigue: etichetta / cifra con cui si confonde', en: 'Ambiguous digits: label / digit it is confused with' },
  sampleClean: { it: 'Carica la cifra {label} del test', en: 'Load the test digit {label}' },
  sampleAmbiguous: {
    it: 'Carica la cifra ambigua {pair}: è un {label}, ma somiglia a un {rival}',
    en: 'Load the ambiguous digit {pair}: it is a {label}, but it looks like a {rival}',
  },
  drawHint: {
    it: 'Disegna nel riquadro nero (mouse o dito): la cifra viene ritagliata e centrata come in MNIST. Sopra una cifra di esempio i tratti si aggiungono.',
    en: 'Draw in the black square (mouse or finger): the digit is cropped and centered as in MNIST. On top of a sample digit your strokes are added.',
  },
  clear: { it: 'Cancella', en: 'Clear' },
  undo: { it: 'Annulla tratto', en: 'Undo stroke' },
  drawAria: { it: 'Riquadro per disegnare una cifra. {state}', en: 'Square to draw a digit on. {state}' },
  drawStateInk: { it: 'La rete vede un {a} con probabilità {pa}.', en: 'The network sees a {a} with probability {pa}.' },
  drawStateEmpty: { it: 'Il disegno è vuoto.', en: 'The drawing is empty.' },

  // ---- Controls -------------------------------------------------------------------------------
  classSlider: { it: 'Classe c da spiegare', en: 'Class c to explain' },
  patchSlider: { it: 'Lato della patch (pixel)', en: 'Patch side (pixels)' },
  lambdaSlider: { it: 'Penalità L2 λ', en: 'L2 penalty λ' },
  jitterSlider: { it: 'Jitter massimo (pixel)', en: 'Largest jitter (pixels)' },
  seedSlider: { it: 'Seme casuale', en: 'Random seed' },
  levelSlider: { it: 'Strati con pesi casuali', en: 'Layers with random weights' },
  startTitle: { it: 'Immagine di partenza', en: 'Starting image' },
  startBlank: { it: 'Vuota', en: 'Blank' },
  startNoise: { it: 'Rumore', en: 'Noise' },
  compareTitle: { it: 'Confronto delle mappe', en: 'Compare the maps' },
  compareAbs: { it: 'Valori assoluti', en: 'Absolute values' },
  compareSigned: { it: 'Valori con segno', en: 'Signed values' },
  outlineCheck: { it: 'Mostra il contorno della cifra', en: 'Show the outline of the digit' },
  predictedNote: { it: 'La classe prevista è {a}: sposta il cursore per spiegare un’altra classe.', en: 'The predicted class is {a}: move the slider to explain another class.' },

  // ---- Panels ---------------------------------------------------------------------------------
  inputPanel: { it: 'Ingresso 28 × 28', en: 'Input 28 × 28' },
  trainedPanel: { it: 'Rete addestrata', en: 'Trained network' },
  randomPanel: { it: 'Pesi casuali', en: 'Random weights' },
  imagePanel: { it: 'Immagine dopo {t} passi', en: 'Image after {t} steps' },
  realPanel: { it: 'Un {c} vero del test', en: 'A real test {c}' },
  grayNote: { it: 'bianco = 1 · nero = 0', en: 'white = 1 · black = 0' },
  mapAria: { it: '{title} per la classe {c}: {note}.', en: '{title} for class {c}: {note}.' },
  inputAria: { it: 'Cifra in ingresso alla rete, 28 per 28 pixel.', en: 'Digit fed to the network, 28 by 28 pixels.' },
  emptyMap: { it: 'Nessuna evidenza positiva per la classe {c}: dopo la ReLU la mappa è tutta zero.', en: 'No positive evidence for class {c}: after the ReLU the map is all zero.' },
  noInput: { it: 'Disegna una cifra o sceglila dall’elenco: senza ingresso non c’è nulla da spiegare.', en: 'Draw a digit or pick one from the list: with no input there is nothing to explain.' },
  loading: { it: 'Carico la rete addestrata…', en: 'Loading the trained network…' },
  loadError: { it: 'Non riesco a caricare la rete addestrata. Controlla la connessione e riprova.', en: 'Could not load the trained network. Check your connection and try again.' },
  retry: { it: 'Riprova', en: 'Try again' },
  waiting: { it: 'In attesa della rete…', en: 'Waiting for the network…' },
  none: { it: '—', en: '—' },

  // ---- Grad-CAM details -----------------------------------------------------------------------
  camAlpha: {
    it: 'Pesi α dei 16 canali della convoluzione 2 (media spaziale del gradiente), 4 canali per riga.',
    en: 'Weights α of the 16 channels of convolution 2 (spatial mean of the gradient), 4 channels per row.',
  },
  camRaw: {
    it: 'Somma pesata Σ α·A su 8 × 8 celle, prima della ReLU: la ReLU azzera le celle blu.',
    en: 'Weighted sum Σ α·A over 8 × 8 cells, before the ReLU: the ReLU zeroes the blue cells.',
  },
  alphaScale: { it: 'α', en: 'α' },
  rawScale: { it: 'Σ α·A', en: 'Σ α·A' },
  alphaAria: { it: 'Pesi α dei sedici canali, in una griglia 4 per 4.', en: 'Weights α of the sixteen channels, in a 4 by 4 grid.' },
  rawAria: { it: 'Mappa 8 per 8 della somma pesata, prima della ReLU.', en: '8 by 8 map of the weighted sum, before the ReLU.' },
  alphaRows: { it: 'canali {a}–{b}', en: 'channels {a}–{b}' },

  // ---- Sanity check ---------------------------------------------------------------------------
  sanityBars: { it: 'Correlazione di rango tra la mappa addestrata e quella a pesi casuali', en: 'Rank correlation between the trained map and the random-weights map' },
  sanityBarsAria: { it: 'Correlazione tra le mappe prima e dopo la randomizzazione, per i quattro metodi.', en: 'Correlation between the maps before and after randomization, for the four methods.' },
  sanityNote: {
    it: 'Vicino a 1 la mappa non è cambiata: il metodo non sta guardando i pesi. Vicino a 0 (o negativo) è cambiata molto.',
    en: 'Near 1 the map has not changed: the method is not looking at the weights. Near 0 (or negative) it changed a lot.',
  },
  sanityOff: { it: 'Porta «Strati con pesi casuali» a 1, 2 o 3 per confrontare le mappe.', en: 'Move “Layers with random weights” to 1, 2 or 3 to compare the maps.' },
  sanityShort: { it: '|∂z/∂x|', en: '|∂z/∂x|' },
  sanityGxi: { it: 'g·x', en: 'g·x' },
  sanityOcc: { it: 'occl.', en: 'occl.' },
  sanityCam: { it: 'Grad-CAM', en: 'Grad-CAM' },

  // ---- Status badge ---------------------------------------------------------------------------
  status: {
    neutral: { it: 'Come leggerla', en: 'How to read it' },
    empty: { it: 'Mappa vuota', en: 'Empty map' },
    changes: { it: 'La mappa cambia', en: 'The map changes' },
    same: { it: 'La mappa non cambia', en: 'The map does not change' },
    run: { it: 'In salita', en: 'Climbing' },
    fooled: { it: 'Sicura, ma non è una cifra', en: 'Confident, but not a digit' },
    idle: { it: 'Ferma al punto di partenza', en: 'Still at the starting point' },
    none: { it: 'Nessun ingresso', en: 'No input' },
  },
  hints: {
    saliency: {
      it: 'Più giallo = il punteggio della classe cambia di più se muovi quel pixel. Ma guarda: tanta parte della luce cade fuori dalla cifra.',
      en: 'Yellower = the class score changes more when you nudge that pixel. But look: much of the light falls outside the digit.',
    },
    gradxinput: {
      it: 'Rosso = quel pixel di inchiostro alza il punteggio, blu = lo abbassa. Fuori dall’inchiostro (pixel 0) il prodotto è sempre 0.',
      en: 'Red = that ink pixel raises the score, blue = lowers it. Off the ink (pixel 0) the product is always 0.',
    },
    occlusion: {
      it: 'Il quadrato tratteggiato è la patch che, coperta, fa calare di più il punteggio: lì c’è l’evidenza per la classe.',
      en: 'The dashed square is the patch that, when covered, lowers the score the most: that is where the evidence for the class is.',
    },
    gradcam: {
      it: 'Giallo = regioni (8 × 8 celle ingrandite) i cui canali spingono la classe. La ReLU tiene solo l’evidenza positiva.',
      en: 'Yellow = regions (8 × 8 cells enlarged) whose channels push the class. The ReLU keeps only the positive evidence.',
    },
    ascent: {
      it: 'Premi Avvia: a ogni passo i pixel si muovono nel verso che alza il punteggio della classe, con un freno L2 e un piccolo jitter.',
      en: 'Press Play: at every step the pixels move in the direction that raises the class score, with an L2 brake and a little jitter.',
    },
  } satisfies Record<Method, LangText>,
  emptyHint: {
    it: 'Il Grad-CAM mostra solo l’evidenza positiva a questo livello: se tutte le celle sono negative la mappa è vuota, ma ciò non vuol dire che non ci sia alcuna evidenza (guarda la griglia 8 × 8).',
    en: 'Grad-CAM shows only positive evidence at this layer: if every cell is negative the map is empty, but that does not mean there is no evidence at all (look at the 8 × 8 grid).',
  },
  sameHint: {
    it: 'ρ = {rho}: con pesi casuali la mappa è quasi uguale a prima. Un metodo così non spiega la rete: in gran parte mostra dov’è l’inchiostro.',
    en: 'ρ = {rho}: with random weights the map is almost the same as before. A method like this does not explain the network: it mostly shows where the ink is.',
  },
  changesHint: {
    it: 'ρ = {rho}: con pesi casuali la mappa cambia molto. È ciò che ci aspettiamo da un metodo che dipende dalla rete.',
    en: 'ρ = {rho}: with random weights the map changes a lot. That is what we expect from a method that depends on the network.',
  },
  undefinedHint: {
    it: 'Con questi pesi casuali la mappa è tutta uguale a zero e la correlazione non è definita.',
    en: 'With these random weights the map is all zero and the correlation is undefined.',
  },
  idleHint: {
    it: 'Il punto di partenza è {start}. Avvia o fai un passo: fino ad allora non è stato calcolato nulla.',
    en: 'The starting point is {start}. Play or take a step: nothing has been computed until then.',
  },
  runHint: {
    it: 'Passo {t} di {n}: la probabilità della classe {c} è {p}.',
    en: 'Step {t} of {n}: the probability of class {c} is {p}.',
  },
  fooledHint: {
    it: 'La rete dà alla classe {c} il {p}, ma l’immagine è un grumo di puntini: massima confidenza, nessuna cifra. È il seme degli esempi avversari (lezione 9.1, in arrivo).',
    en: 'The network gives class {c} {p}, yet the image is a scatter of specks: maximum confidence, no digit. This is the seed of adversarial examples (lesson 9.1, coming soon).',
  },
  startBlankName: { it: 'un’immagine nera', en: 'a black image' },
  startNoiseName: { it: 'rumore casuale', en: 'random noise' },

  // ---- Readout labels' values -----------------------------------------------------------------
  stepValue: { it: '{t} / {n}', en: '{t} / {n}' },
  cellsValue: { it: '{k} / 64', en: '{k} / 64' },

  // ---- Legend ---------------------------------------------------------------------------------
  legendSeq: { it: 'Viola scuro → giallo: da 0 al massimo (|gradiente|, Grad-CAM)', en: 'Dark purple → yellow: from 0 to the maximum (|gradient|, Grad-CAM)' },
  legendDiv: { it: 'Blu ← bianco → rosso: negativo, zero, positivo (gradiente × ingresso, occlusione)', en: 'Blue ← white → red: negative, zero, positive (gradient × input, occlusion)' },
  legendGray: { it: 'Scala di grigi: 0 nero, 1 bianco (ingresso, immagini della salita)', en: 'Gray scale: 0 black, 1 white (input, images of the ascent)' },
  legendOutline: { it: 'Linea bianca: contorno della cifra', en: 'White line: outline of the digit' },
  legendPatch: { it: 'Quadrato tratteggiato bianco: la patch dell’occlusione con il calo maggiore', en: 'White dashed square: the occlusion patch with the largest drop' },
  howToRead: {
    it: 'Ogni mappa è disegnata sulla griglia 28 × 28 dell’ingresso, con la propria scala (i numeri sotto la barra dei colori). Scegli la classe c: tutte le mappe spiegano il punteggio z di quella classe, non per forza di quella prevista. Con il contorno bianco vedi dove cade la cifra. Nel «Modello di classe» non c’è una cifra da spiegare: parti da un’immagine nera o da rumore e sali lungo il gradiente. Nel controllo di sanità la mappa a destra è quella della stessa cifra con pesi casuali: più le due mappe sono uguali, più il metodo mostra l’ingresso e meno la rete.',
    en: 'Every map is drawn on the 28 × 28 grid of the input, with its own scale (the numbers under the color bar). Pick the class c: all the maps explain the score z of that class, not necessarily the predicted one. The white outline shows where the digit sits. In “Class model” there is no digit to explain: start from a black image or from noise and climb along the gradient. In the sanity check the map on the right is that of the same digit with random weights: the more the two maps agree, the more the method shows the input and the less the network.',
  },

  caption: {
    it: 'Classe {c}: punteggio z = {z}, probabilità {p}.',
    en: 'Class {c}: score z = {z}, probability {p}.',
  },
  captionAscent: {
    it: 'Classe {c}, passo {t} di {n}.',
    en: 'Class {c}, step {t} of {n}.',
  },

  // ---- Preview --------------------------------------------------------------------------------
  previewCaption: {
    it: 'Classe {c}: punteggio z = {z}, probabilità {p}. {cells}',
    en: 'Class {c}: score z = {z}, probability {p}. {cells}',
  },
  previewCells: { it: 'Celle con evidenza: {k} su 64.', en: 'Cells with evidence: {k} of 64.' },
  previewHint: {
    it: 'Sposta il cursore: la stessa cifra, ma la regione che spinge ogni classe è diversa (la 9 non ne ha alcuna).',
    en: 'Move the slider: the same digit, but the region that pushes each class is different (the 9 has none).',
  },
} as const;

/** Strings that are not plain {it,en} pairs are listed here so the tests can walk through all of them. */
export function allTexts(): LangText[] {
  const out: LangText[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'object' && value !== null) {
      const record = value as Record<string, unknown>;
      if (typeof record.it === 'string' && typeof record.en === 'string') out.push(record as LangText);
      else Object.values(record).forEach(walk);
    }
  };
  walk(strings);
  walk(methodLabels);
  walk(mapTitles);
  walk(scaleNotes);
  walk(levelNames);
  return out;
}
