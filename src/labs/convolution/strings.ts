import type { Lang, LangText } from '../../i18n';
import type { KernelKind, PresetId } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // ---- Maps -----------------------------------------------------------------------------------
  inputTitle: { it: 'Immagine di ingresso (16 × 16)', en: 'Input image (16 × 16)' },
  outputTitle: { it: 'Mappa di uscita (14 × 14)', en: 'Output feature map (14 × 14)' },
  targetTitle: { it: 'Mappa bersaglio (14 × 14)', en: 'Target map (14 × 14)' },
  range: { it: 'valori da {min} a {max}', en: 'values from {min} to {max}' },
  inputAria: {
    it: 'Immagine in scala di grigi 16 per 16. Il riquadro arancione è la finestra 3 per 3 del kernel, con angolo in alto a sinistra alla riga {row}, colonna {col}. Clicca per spostarla.',
    en: '16 by 16 grayscale image. The orange square is the 3 by 3 kernel window, with its top-left corner at row {row}, column {col}. Click to move it.',
  },
  outputAria: {
    it: 'Mappa di uscita 14 per 14, valori da {min} a {max}. Il pixel evidenziato è l’uscita alla riga {row}, colonna {col}, con valore {value}. Clicca per spostare la finestra.',
    en: '14 by 14 output feature map, values from {min} to {max}. The highlighted pixel is the output at row {row}, column {col}, with value {value}. Click to move the window.',
  },
  targetAria: {
    it: 'Mappa bersaglio 14 per 14 prodotta da un kernel nascosto, valori da {min} a {max}.',
    en: '14 by 14 target map produced by a hidden kernel, values from {min} to {max}.',
  },
  previewAria: {
    it: 'Anteprima: kernel {kernel} che scorre su un’immagine 16 per 16 e produce la mappa 14 per 14. Posizione attuale: riga {row}, colonna {col}.',
    en: 'Preview: {kernel} kernel sliding over a 16 by 16 image and producing the 14 by 14 map. Current position: row {row}, column {col}.',
  },
  pickHint: {
    it: 'Clicca su un pixel delle mappe per spostare la finestra, oppure usa gli slider.',
    en: 'Click a pixel in the maps to move the window, or use the sliders.',
  },
  previewHint: {
    it: 'Scegli un kernel e guarda come la finestra 3 × 3 costruisce la mappa, un pixel alla volta.',
    en: 'Pick a kernel and watch the 3 × 3 window build the map, one pixel at a time.',
  },

  // ---- Controls -------------------------------------------------------------------------------
  presetLabel: { it: 'Kernel', en: 'Kernel' },
  presetsTitle: { it: 'Kernel predefiniti', en: 'Kernel presets' },
  controlsTitle: { it: 'Finestra e kernel', en: 'Window and kernel' },
  row: { it: 'Riga i della finestra', en: 'Window row i' },
  col: { it: 'Colonna j della finestra', en: 'Window column j' },
  kernelTitle: { it: 'Kernel 3 × 3 (modificabile)', en: '3 × 3 kernel (editable)' },
  kernelCell: { it: 'Peso del kernel, riga {r}, colonna {c}', en: 'Kernel weight, row {r}, column {c}' },
  kernelGroup: { it: 'Pesi del kernel', en: 'Kernel weights' },
  flip: {
    it: 'Convoluzione vera (kernel ribaltato di 180°)',
    en: 'True convolution (kernel flipped by 180°)',
  },
  preset: {
    identity: { it: 'Identità', en: 'Identity' },
    sobelX: { it: 'Sobel x (bordi verticali)', en: 'Sobel x (vertical edges)' },
    sobelY: { it: 'Sobel y (bordi orizzontali)', en: 'Sobel y (horizontal edges)' },
    laplacian: { it: 'Laplaciano', en: 'Laplacian' },
    box: { it: 'Sfocatura a scatola', en: 'Box blur' },
    gaussian: { it: 'Sfocatura gaussiana', en: 'Gaussian blur' },
    sharpen: { it: 'Nitidezza', en: 'Sharpen' },
  } satisfies Record<PresetId, LangText>,
  presetShort: {
    identity: { it: 'identità', en: 'identity' },
    sobelX: { it: 'Sobel x', en: 'Sobel x' },
    sobelY: { it: 'Sobel y', en: 'Sobel y' },
    laplacian: { it: 'laplaciano', en: 'Laplacian' },
    box: { it: 'box blur', en: 'box blur' },
    gaussian: { it: 'gaussiano', en: 'Gaussian' },
    sharpen: { it: 'nitidezza', en: 'sharpen' },
    custom: { it: 'personalizzato', en: 'custom' },
  } satisfies Record<PresetId | 'custom', LangText>,
  custom: { it: 'Personalizzato', en: 'Custom' },

  // ---- Step by step ---------------------------------------------------------------------------
  stepTitle: { it: 'Passo per passo: il prodotto scalare in (i, j)', en: 'Step by step: the dot product at (i, j)' },
  patchLabel: { it: 'Pixel sotto la finestra', en: 'Pixels under the window' },
  kernelLabel: { it: 'Kernel', en: 'Kernel' },
  kernelFlippedLabel: { it: 'Kernel ribaltato', en: 'Flipped kernel' },
  productsLabel: { it: 'Prodotti', en: 'Products' },
  sumLine: { it: 'Somma dei 9 prodotti = {sum}', en: 'Sum of the 9 products = {sum}' },
  gridAria: { it: '{what}, matrice 3 per 3', en: '{what}, 3 by 3 matrix' },

  // ---- Readout, legend ------------------------------------------------------------------------
  readoutTitle: { it: 'Valori nella posizione corrente', en: 'Values at the current position' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  legendWindow: {
    it: 'Finestra 3 × 3 sull’ingresso e pixel di uscita corrispondente',
    en: '3 × 3 window on the input and its output pixel',
  },
  legendGray: { it: 'Ingresso: da scuro (0) a chiaro (1)', en: 'Input: from dark (0) to bright (1)' },
  legendViridis: {
    it: 'Uscita: dal valore minimo (viola) al massimo (giallo)',
    en: 'Output: from the lowest value (purple) to the highest (yellow)',
  },
  legendEmpty: { it: 'Pixel di uscita non ancora calcolato', en: 'Output pixel not yet computed' },
  howToRead: {
    it: 'A sinistra c’è l’immagine di ingresso: il riquadro arancione è la finestra 3 × 3 su cui il kernel sta lavorando. Sotto vedi i nove pixel, i nove pesi e i nove prodotti: la loro somma è il valore del pixel arancione nella mappa di uscita. Spostando la finestra (slider, clic, oppure ▶) la mappa si riempie un pixel alla volta, con lo stesso kernel in ogni posizione: è la condivisione dei pesi. Nella mappa il colore va dal viola (valore più basso) al giallo (più alto): le zone chiare sono quelle in cui l’immagine somiglia al kernel. Nello scenario Difficile la mappa bersaglio è a destra e l’errore (MSE) misura quanto la tua mappa se ne discosta.',
    en: 'On the left is the input image: the orange square is the 3 × 3 window the kernel is working on. Below you see the nine pixels, the nine weights and the nine products: their sum is the value of the orange pixel in the output map. As you move the window (sliders, click, or ▶) the map fills in one pixel at a time, with the same kernel at every position: that is weight sharing. In the map, color goes from purple (lowest value) to yellow (highest): bright areas are where the image resembles the kernel. In the Hard scenario the target map is on the right and the error (MSE) measures how far your map is from it.',
  },

  // ---- Status ---------------------------------------------------------------------------------
  kind: {
    zero: {
      label: { it: 'Kernel nullo', en: 'Zero kernel' },
      hint: { it: 'Tutti i pesi sono 0: l’uscita è sempre 0.', en: 'All weights are 0: the output is always 0.' },
    },
    identity: {
      label: { it: 'Identità', en: 'Identity' },
      hint: {
        it: 'Un solo peso 1 al centro: l’uscita copia l’ingresso (senza il bordo).',
        en: 'A single weight 1 in the center: the output copies the input (minus the border).',
      },
    },
    smooth: {
      label: { it: 'Filtro di sfocatura', en: 'Smoothing filter' },
      hint: {
        it: 'Pesi non negativi: ogni uscita è una media pesata dei vicini. La somma dei pesi ({sum}) moltiplica la luminosità media.',
        en: 'Non-negative weights: each output is a weighted average of its neighbors. The sum of the weights ({sum}) scales the mean brightness.',
      },
    },
    edge: {
      label: { it: 'Rilevatore di bordi', en: 'Edge detector' },
      hint: {
        it: 'I pesi sommano a 0: le zone uniformi danno 0, solo le variazioni di luminosità lasciano un segno.',
        en: 'The weights sum to 0: uniform areas give 0, only changes in brightness leave a trace.',
      },
    },
    sharpen: {
      label: { it: 'Esaltatore di dettagli', en: 'Detail booster' },
      hint: {
        it: 'Pesi di segno misto con somma positiva ({sum}): esalta le differenze locali e amplifica il rumore.',
        en: 'Mixed-sign weights with a positive sum ({sum}): boosts local differences and amplifies noise.',
      },
    },
    other: {
      label: { it: 'Kernel personalizzato', en: 'Custom kernel' },
      hint: {
        it: 'La somma dei pesi è {sum}: guarda la mappa per capire che cosa rileva.',
        en: 'The weights sum to {sum}: look at the map to see what it detects.',
      },
    },
  } satisfies Record<KernelKind, { label: LangText; hint: LangText }>,
  matchLabel: { it: 'Bersaglio raggiunto', en: 'Target reached' },
  matchHint: {
    it: 'La tua mappa coincide con quella nascosta: errore 0.',
    en: 'Your map is identical to the hidden one: error 0.',
  },
  missLabel: { it: 'Non ancora', en: 'Not yet' },
  missHint: {
    it: 'Confronta le due mappe: dove differiscono? Modifica i pesi per ridurre l’errore.',
    en: 'Compare the two maps: where do they differ? Edit the weights to lower the error.',
  },
} as const;
