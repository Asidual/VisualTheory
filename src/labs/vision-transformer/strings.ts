import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export type RegimeId = 'model' | 'fine' | 'coarse' | 'sharp' | 'spread' | 'intact' | 'kept' | 'changed' | 'loading' | 'error';

/**
 * Texts of the lab. Plain-text strings use Unicode (n², P², no underscores or carets); `.lab-subtitle` titles are
 * uppercased by the stylesheet, so they contain no Greek letters or one-letter symbols.
 */
export const strings = {
  // Loading
  loading: { it: 'Carico il modello addestrato…', en: 'Loading the trained model…' },
  loadError: { it: 'Non riesco a caricare il modello addestrato.', en: 'The trained model could not be loaded.' },
  retry: { it: 'Riprova', en: 'Try again' },
  waiting: { it: 'In attesa del modello…', en: 'Waiting for the model…' },

  // Samples
  cleanDigits: { it: 'Cifre pulite', en: 'Clean digits' },
  ambiguousDigits: { it: 'Cifre ambigue (? = etichetta vera)', en: 'Ambiguous digits (? = true label)' },
  cleanOne: { it: 'pulita', en: 'clean' },
  ambiguousOne: { it: 'ambigua', en: 'ambiguous' },
  sampleAria: { it: 'Cifra {id}, {kind}', en: 'Digit {id}, {kind}' },
  digit: { it: 'Cifra', en: 'Digit' },

  // Preview
  previewHint: {
    it: 'Cambia cifra: le patch colorate mostrano quanto il token [CLS] guarda ciascuna patch nell’ultimo strato; il riquadro segna la preferita.',
    en: 'Change the digit: the colored patches show how much the [CLS] token looks at each patch in the last layer; the outline marks its favorite.',
  },
  previewAria: {
    it: 'Cifra {digit} tagliata in 16 patch 7 per 7, colorate secondo l’attenzione di [CLS] (strato 2, testa 1). Il modello risponde {top} con probabilità {p}; la patch preferita è la numero {patch}, con peso {w}.',
    en: 'Digit {digit} cut into 16 patches of 7 by 7, colored by the attention of [CLS] (layer 2, head 1). The model answers {top} with probability {p}; the favorite patch is number {patch}, with weight {w}.',
  },
  previewCaption: {
    it: 'Cifra {digit}: risposta {top} ({p}). [CLS] guarda soprattutto la patch {patch} ({w}).',
    en: 'Digit {digit}: answer {top} ({p}). [CLS] looks mostly at patch {patch} ({w}).',
  },

  // Panel titles
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // Easy: from image to tokens
  easyDigitTitle: { it: 'La cifra tagliata in patch', en: 'The digit cut into patches' },
  easyDigitAria: {
    it: 'Cifra 28 per 28 tagliata in {n} patch di lato {p}. Token selezionato: {token}.',
    en: '28 by 28 digit cut into {n} patches of side {p}. Selected token: {token}.',
  },
  easyDigitCaption: {
    it: 'Patch {p} × {p}: {n} patch, numerate per righe da 1. Tocca una patch per sceglierla.',
    en: '{p} × {p} patches: {n} patches, numbered row by row from 1. Tap a patch to pick it.',
  },
  tokenCls: { it: '[CLS]', en: '[CLS]' },
  patchTitle: { it: 'Valori dei pixel della patch {k} (0 = viola scuro, 1 = giallo)', en: 'Pixel values of patch {k} (0 = dark purple, 1 = yellow)' },
  patchClsTitle: { it: 'Il token [CLS]', en: 'The [CLS] token' },
  patchAria: { it: 'Patch {k}: griglia {p} per {p} di valori dei pixel, da 0 a 1.', en: 'Patch {k}: {p} by {p} grid of pixel values, from 0 to 1.' },
  clsNote: {
    it: '[CLS] non viene da nessuna patch: è un vettore appreso che il modello aggiunge in testa alla sequenza. Nella matrice è la riga colorata in alto.',
    en: '[CLS] does not come from any patch: it is a learned vector that the model puts at the head of the sequence. In the matrix it is the colored row on top.',
  },
  easyMatrixTitle: { it: 'La matrice dei token', en: 'The token matrix' },
  easyMatrixAria: {
    it: 'Matrice dei token: {n} righe, una per token ([CLS] più le patch), e {len} colonne, i pixel appiattiti di ogni patch.',
    en: 'Token matrix: {n} rows, one per token ([CLS] plus the patches), and {len} columns, the flattened pixels of each patch.',
  },
  easyMatrixCaption: {
    it: '{n} righe (token) × {len} colonne (pixel di una patch, letti per righe). Tocca una riga per sceglierla.',
    en: '{n} rows (tokens) × {len} columns (pixels of a patch, read row by row). Tap a row to pick it.',
  },
  easyCostTitle: { it: 'Costo al variare di P', en: 'Cost as P changes' },
  costRow: { it: 'Lato della patch P = {p}', en: 'Patch side P = {p}' },
  costNums: { it: 'n = {n} · n² = {e}', en: 'n = {n} · n² = {e}' },
  costSub: {
    it: 'Un vettore di {len} pixel per patch; il livello di embedding avrebbe {emb} parametri con d = 32.',
    en: 'A vector of {len} pixels per patch; the embedding layer would have {emb} parameters at d = 32.',
  },
  patchSide: { it: 'Lato della patch P', en: 'Patch side P' },
  tokenChoice: { it: 'Token scelto', en: 'Chosen token' },

  // Medium: inside the trained model
  mediumProbsTitle: { it: 'Che cosa risponde il modello', en: 'What the model answers' },
  probsAria: { it: 'Probabilità delle dieci cifre. La più probabile è {top}, con {p}.', en: 'Probabilities of the ten digits. The most probable is {top}, with {p}.' },
  mediumHeadsTitle: { it: 'Dove guarda [CLS], strato per strato', en: 'Where [CLS] looks, layer by layer' },
  headTitle: { it: 'Strato {layer} · testa {head}', en: 'Layer {layer} · head {head}' },
  headAria: {
    it: 'Strato {layer} · testa {head}: [CLS] guarda soprattutto la patch {patch} ({w}). Premi per scegliere questa mappa.',
    en: 'Layer {layer} · head {head}: [CLS] looks mostly at patch {patch} ({w}). Press to choose this map.',
  },
  headsCaption: {
    it: 'Le quattro mappe hanno la stessa scala: il giallo è il peso più alto tra le quattro ({max}). Il riquadro segna la patch preferita di ogni testa.',
    en: 'The four maps share one scale: yellow is the largest weight of the four ({max}). The outline marks the favorite patch of each head.',
  },
  mediumMatrixTitle: { it: 'Matrice di attenzione completa, strato {layer} testa {head}', en: 'Full attention matrix, layer {layer} head {head}' },
  matrixScale: { it: 'peso', en: 'weight' },
  matrixAria: {
    it: 'Matrice di attenzione 17 per 17 dello strato {layer}, testa {head}: righe = token che guardano (C è [CLS]), colonne = token guardati. Ogni riga somma a 1. La prima riga è quella di [CLS].',
    en: '17 by 17 attention matrix of layer {layer}, head {head}: rows = tokens that look (C is [CLS]), columns = tokens looked at. Each row sums to 1. The first row is the one of [CLS].',
  },
  matrixCaption: {
    it: 'Righe: i token che guardano (C è [CLS]). Colonne: i token guardati. Ogni riga somma a 1 (scala fissata a 0–0.5). La riga di [CLS], evidenziata, è la mappa colorata qui sopra (senza la sua casella su [CLS] stesso, che pesa circa il 2–3%); le altre righe sono le patch che guardano gli altri token.',
    en: 'Rows: the tokens that look (C is [CLS]). Columns: the tokens looked at. Each row sums to 1 (scale fixed at 0–0.5). The highlighted [CLS] row is the colored map above (without its cell on [CLS] itself, about 2–3%); the other rows are patches looking at the other tokens.',
  },
  layer: { it: 'Strato', en: 'Layer' },
  head: { it: 'Testa', en: 'Head' },

  // Hard: position
  hardPositionTitle: { it: 'Somiglianza tra le posizioni apprese', en: 'Similarity of the learned positions' },
  simAria: {
    it: 'Mappa della patch {k} (riga {row}, colonna {col}): somiglianza coseno del suo vettore di posizione con quelli di tutte le 16 patch.',
    en: 'Map of patch {k} (row {row}, column {col}): cosine similarity of its position vector with those of all 16 patches.',
  },
  simCaption: { it: 'Patch {k}', en: 'Patch {k}' },
  simsCaption: {
    it: 'Ogni quadratino è una patch e contiene una mappa 4 × 4: il colore di una cella dice quanto il vettore di posizione di quella patch somiglia a quello della patch del quadratino. Rosso: simili; blu: opposti. La cella rosso scuro è la patch stessa (somiglianza 1).',
    en: 'Each small square is a patch and holds a 4 × 4 map: the color of a cell says how much the position vector of that patch resembles the one of the square’s patch. Red: similar; blue: opposite. The dark red cell is the patch itself (similarity 1).',
  },
  hardShuffleTitle: { it: 'Rimescolare le patch', en: 'Shuffling the patches' },
  original: { it: 'Originale', en: 'Original' },
  shuffled: { it: 'Rimescolata', en: 'Shuffled' },
  notShuffled: { it: 'Come l’originale', en: 'Same as the original' },
  originalAria: { it: 'Cifra originale; il modello risponde {top}.', en: 'Original digit; the model answers {top}.' },
  shuffledAria: { it: 'Cifra con le patch nell’ordine mostrato; il modello risponde {top}.', en: 'Digit with the patches in the order shown; the model answers {top}.' },
  hardCompareTitle: { it: 'Confronto con la CNN della lezione 4.4', en: 'Comparison with the CNN of lesson 4.4' },
  compareVit: { it: 'Vision Transformer: parametri · accuratezza', en: 'Vision Transformer: parameters · accuracy' },
  compareVitSub: {
    it: 'Accuratezza sui 10 000 esempi di test, con traslazioni casuali in addestramento (vedi la teoria).',
    en: 'Accuracy on the 10,000 test examples, trained with random translations (see the theory).',
  },
  compareCnn: { it: 'CNN: parametri · accuratezza', en: 'CNN: parameters · accuracy' },
  compareCnnSub: { it: 'Stessi 10 000 esempi di test, addestrata senza traslazioni.', en: 'Same 10,000 test examples, trained without translations.' },
  curveVit: { it: 'Vision Transformer', en: 'Vision Transformer' },
  curveCnn: { it: 'CNN', en: 'CNN' },
  epoch: { it: 'epoca', en: 'epoch' },
  accuracyPct: { it: 'accuratezza test %', en: 'test accuracy %' },
  curveAria: {
    it: 'Accuratezza sul test epoca per epoca: Vision Transformer (linea continua) e CNN (linea tratteggiata).',
    en: 'Test accuracy epoch by epoch: Vision Transformer (solid line) and CNN (dashed line).',
  },
  curveCaption: {
    it: 'Linea continua: Vision Transformer. Tratteggiata: CNN. Il ViT parte più lento e usa più parametri; le due curve non sono un confronto alla pari (la CNN ha 10 epoche, il ViT più epoche e traslazioni).',
    en: 'Solid line: Vision Transformer. Dashed: CNN. The ViT starts slower and uses more parameters; the two curves are not a like-for-like comparison (the CNN had 10 epochs, the ViT more epochs and translations).',
  },
  positionPatch: { it: 'Patch evidenziata', en: 'Highlighted patch' },
  shuffleToggle: { it: 'Rimescola le patch (le posizioni restano ferme)', en: 'Shuffle the patches (positions stay put)' },
  shuffleRun: { it: 'Ordine casuale numero', en: 'Random order number' },

  // Badge
  regime: {
    model: {
      label: { it: 'Come il modello', en: 'As in the model' },
      hint: {
        it: 'P = {p}: {n} token e {e} pesi di attenzione per testa. È la scelta del modello addestrato.',
        en: 'P = {p}: {n} tokens and {e} attention weights per head. This is the choice of the trained model.',
      },
    },
    fine: {
      label: { it: 'Molti token', en: 'Many tokens' },
      hint: {
        it: 'P = {p}: {n} token e {e} pesi per testa. Più dettaglio, ma l’attenzione costa come n².',
        en: 'P = {p}: {n} tokens and {e} weights per head. More detail, but attention costs like n².',
      },
    },
    coarse: {
      label: { it: 'Pochi token', en: 'Few tokens' },
      hint: {
        it: 'P = {p}: solo {n} token e {e} pesi. Costo minimo, ma ogni patch contiene un pezzo grande della cifra.',
        en: 'P = {p}: only {n} tokens and {e} weights. Minimal cost, but each patch holds a big piece of the digit.',
      },
    },
    sharp: {
      label: { it: 'Guarda il centro', en: 'Looks at the center' },
      hint: {
        it: 'Questa testa dà almeno metà del peso di [CLS] alle quattro patch centrali (un’attenzione uniforme ne darebbe il 25%).',
        en: 'This head gives at least half of the [CLS] weight to the four central patches (uniform attention would give 25%).',
      },
    },
    spread: {
      label: { it: 'Sguardo ripartito', en: 'Spread-out look' },
      hint: {
        it: 'Meno della metà del peso di [CLS] va alle quattro patch centrali: il resto va ai bordi (uniforme: 25% al centro).',
        en: 'Less than half of the [CLS] weight goes to the four central patches: the rest goes to the borders (uniform: 25% on the center).',
      },
    },
    intact: {
      label: { it: 'Ordine originale', en: 'Original order' },
      hint: {
        it: 'Le patch sono al loro posto: il modello risponde come sempre. Accendi il rimescolamento.',
        en: 'The patches are in place: the model answers as usual. Switch the shuffle on.',
      },
    },
    kept: {
      label: { it: 'Risposta invariata', en: 'Same answer' },
      hint: {
        it: 'Patch rimescolate, ma la risposta è la stessa: capita su una minoranza di cifre.',
        en: 'Shuffled patches, but the answer is the same: it happens on a minority of digits.',
      },
    },
    changed: {
      label: { it: 'Risposta cambiata', en: 'Answer changed' },
      hint: {
        it: 'Stesse patch, posizioni sbagliate: il modello cambia risposta.',
        en: 'Same patches, wrong positions: the model changes its answer.',
      },
    },
    loading: {
      label: { it: 'In attesa', en: 'Waiting' },
      hint: { it: 'Caricamento del modello.', en: 'Loading the model.' },
    },
    error: {
      label: { it: 'Modello non caricato', en: 'Model not loaded' },
      hint: { it: 'Premi «Riprova» per caricare di nuovo il modello addestrato.', en: 'Press “Try again” to load the trained model again.' },
    },
  } satisfies Record<RegimeId, { label: LangText; hint: LangText }>,

  // Legend
  legendInk: { it: 'Inchiostro bianco su nero (il pixel della cifra)', en: 'White ink on black (the pixels of the digit)' },
  legendSelected: { it: 'Contorno: patch o token scelto', en: 'Outline: chosen patch or token' },
  legendPatchScale: {
    it: 'Pixel della patch scelta: dal viola scuro (0, nero) al giallo (1, bianco)',
    en: 'Pixels of the chosen patch: from dark purple (0, black) to yellow (1, white)',
  },
  legendCls: { it: 'Riga colorata: il token [CLS], senza pixel', en: 'Colored row: the [CLS] token, with no pixels' },
  legendAttention: { it: 'Peso di attenzione di [CLS]: dal viola scuro (0) al giallo (il più alto)', en: 'Attention weight of [CLS]: from dark purple (0) to yellow (the highest)' },
  legendPeak: { it: 'Contorno: la patch preferita di [CLS]', en: 'Outline: the favorite patch of [CLS]' },
  legendBars: { it: 'Barre: probabilità delle dieci cifre', en: 'Bars: probabilities of the ten digits' },
  legendSimilarity: { it: 'Somiglianza coseno: blu (−1) – bianco (0) – rosso (+1)', en: 'Cosine similarity: blue (−1) – white (0) – red (+1)' },
  legendVitLine: { it: 'Linea continua: Vision Transformer', en: 'Solid line: Vision Transformer' },
  legendCnnLine: { it: 'Linea tratteggiata: CNN', en: 'Dashed line: CNN' },

  howToRead: {
    easy: {
      it: 'A sinistra la cifra con la griglia di patch; a destra i pixel della patch scelta. Sotto, la matrice dei token: una riga per token, una colonna per pixel della patch; la prima riga è [CLS]. Cambia P: i token e le voci della matrice di attenzione (n²) cambiano di colpo. Valori: n token (patch più [CLS]), n² pesi per testa, P² pixel per patch, N patch.',
      en: 'On the left the digit with the patch grid; on the right the pixels of the chosen patch. Below, the token matrix: one row per token, one column per pixel of the patch; the first row is [CLS]. Change P: the number of tokens and the entries of the attention matrix (n²) jump. Values: n tokens (patches plus [CLS]), n² weights per head, P² pixels per patch, N patches.',
    },
    medium: {
      it: 'Le barre sono la risposta del modello. Le quattro mappe colorate dicono quanto [CLS] guarda ciascuna delle 16 patch in ogni strato e testa. La matrice sotto è l’attenzione completa 17 × 17 della testa scelta; la riga evidenziata è [CLS]. Valori: strato e testa scelti; il peso massimo di [CLS] e la patch che lo riceve; la somma dei pesi sulle quattro patch centrali; la risposta con la sua probabilità.',
      en: 'The bars are the model’s answer. The four colored maps say how much [CLS] looks at each of the 16 patches in every layer and head. The matrix below is the full 17 × 17 attention of the chosen head; the highlighted row is [CLS]. Values: the chosen layer and head; the largest [CLS] weight and the patch that gets it; the total weight on the four central patches; the answer with its probability.',
    },
    hard: {
      it: 'In alto, 16 mappe di somiglianza tra vettori di posizione: rosso vicino alla patch stessa vuol dire che le patch vicine hanno posizioni simili. Poi la cifra con le patch rimescolate e la nuova risposta, e il confronto con la CNN. Valori: la risposta; «c vicine» e «c lontane» sono la somiglianza coseno media della patch evidenziata con le patch adiacenti e con quelle a distanza 4 o più; l’ultima è l’accuratezza sul test (con il rimescolamento: quella dell’ordine scelto).',
      en: 'On top, 16 maps of similarity between position vectors: red near the patch itself means neighboring patches have similar positions. Then the digit with shuffled patches and the new answer, and the comparison with the CNN. Values: the answer; “c near” and “c far” are the mean cosine similarity of the highlighted patch with the adjacent patches and with those at distance 4 or more; the last one is the test accuracy (with the shuffle on: the one of the chosen order).',
    },
  } satisfies Record<'easy' | 'medium' | 'hard', LangText>,
};
