import type { Lang, LangText } from '../../i18n';
import type { Verdict } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // ---- Panels ---------------------------------------------------------------------------------
  drawTitle: { it: 'Il tuo disegno', en: 'Your drawing' },
  inputTitle: { it: 'Ingresso della rete (28 × 28)', en: 'Network input (28 × 28)' },
  probTitle: { it: 'Probabilità (softmax)', en: 'Probabilities (softmax)' },
  mapsTitle: { it: 'Mappe di attivazione, strato per strato', en: 'Feature maps, layer by layer' },
  stageConv1: { it: 'Convoluzione 1 + ReLU: 8 mappe 24 × 24', en: 'Convolution 1 + ReLU: 8 maps 24 × 24' },
  stagePool1: { it: 'Pooling 1: 8 mappe 12 × 12', en: 'Pooling 1: 8 maps 12 × 12' },
  stageConv2: { it: 'Convoluzione 2 + ReLU: 16 mappe 8 × 8', en: 'Convolution 2 + ReLU: 16 maps 8 × 8' },
  stagePool2: { it: 'Pooling 2: 16 mappe 4 × 4 (256 valori)', en: 'Pooling 2: 16 maps 4 × 4 (256 values)' },
  stageDense: {
    it: 'Strato denso: 256 valori → 10 punteggi (logit) → softmax',
    en: 'Dense layer: 256 values → 10 scores (logits) → softmax',
  },
  kernelTitle: { it: 'Kernel della mappa {k} (5 × 5)', en: 'Kernel of map {k} (5 × 5)' },
  kernelPick: { it: 'Clicca una mappa della convoluzione 1 per vederne il kernel.', en: 'Click a map of convolution 1 to see its kernel.' },
  kernelInfo: { it: 'Somma dei pesi {sum} · bias {bias} · attivazione massima su questo disegno {max}', en: 'Sum of the weights {sum} · bias {bias} · maximum activation on this drawing {max}' },
  kernelAria: { it: 'Pesi del kernel 5 per 5 della mappa {k}', en: 'Weights of the 5 by 5 kernel of map {k}' },
  mapPick: { it: 'Mappa {k} della convoluzione 1: mostra il suo kernel', en: 'Map {k} of convolution 1: show its kernel' },
  mapAria: { it: 'Mappa {k} di {stage}, valore massimo {max}', en: 'Map {k} of {stage}, maximum value {max}' },
  controlsTitle: { it: 'Posizione e pennello', en: 'Position and brush' },
  readoutTitle: { it: 'Cosa vede la rete', en: 'What the network sees' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  trainTitle: { it: 'Com’è stata addestrata', en: 'How it was trained' },

  // ---- Controls -------------------------------------------------------------------------------
  shiftX: { it: 'Sposta a destra (pixel)', en: 'Move right (pixels)' },
  shiftY: { it: 'Sposta in basso (pixel)', en: 'Move down (pixels)' },
  brush: { it: 'Spessore del pennello', en: 'Brush thickness' },
  preprocessing: {
    it: 'Pre-trattamento MNIST: ritaglia, scala a 20 pixel, centra',
    en: 'MNIST preprocessing: crop, scale to 20 pixels, center',
  },
  clear: { it: 'Cancella', en: 'Clear' },
  undo: { it: 'Annulla tratto', en: 'Undo stroke' },
  samplesTitle: { it: 'Cifre di esempio (anche da tastiera)', en: 'Sample digits (keyboard friendly)' },
  samplesClean: { it: 'Cifre pulite del test', en: 'Clean test digits' },
  samplesAmbiguous: {
    it: 'Cifre ambigue del test: etichetta / cifra con cui si confonde',
    en: 'Ambiguous test digits: label / digit it is confused with',
  },
  sampleClean: { it: 'Carica la cifra {label} del test', en: 'Load the test digit {label}' },
  sampleAmbiguous: {
    it: 'Carica la cifra ambigua {pair}: è un {label}, ma somiglia a un {rival}',
    en: 'Load the ambiguous digit {pair}: it is a {label}, but it looks like a {rival}',
  },
  drawHint: {
    it: 'Disegna col mouse o col dito nel riquadro nero, oppure carica una cifra di esempio.',
    en: 'Draw with the mouse or a finger in the black square, or load a sample digit.',
  },

  // ---- Readout --------------------------------------------------------------------------------
  none: { it: '—', en: '—' },

  // ---- Status ---------------------------------------------------------------------------------
  verdict: {
    empty: {
      label: { it: 'Nessun disegno', en: 'No drawing' },
      hint: { it: 'Disegna una cifra o carica un esempio.', en: 'Draw a digit or load a sample.' },
    },
    confident: {
      label: { it: 'Sicura', en: 'Confident' },
      hint: { it: 'Dice {a} con il {pa}.', en: 'It says {a} with {pa}.' },
    },
    competing: {
      label: { it: 'Due cifre in gara', en: 'Two digits compete' },
      hint: { it: '{a} ({pa}) e {b} ({pb}): la rete non decide.', en: '{a} ({pa}) and {b} ({pb}): the network cannot decide.' },
    },
    unsure: {
      label: { it: 'Poco sicura', en: 'Unsure' },
      hint: { it: 'La migliore, {a}, ha solo il {pa}.', en: 'The best one, {a}, has only {pa}.' },
    },
    outside: {
      label: { it: 'Fuori distribuzione', en: 'Out of distribution' },
      hint: {
        it: 'Dice {a} con il {pa}, ma un ingresso così non è mai stato visto in addestramento.',
        en: 'It says {a} with {pa}, but an input like this was never seen in training.',
      },
    },
  } satisfies Record<Verdict | 'outside', { label: LangText; hint: LangText }>,
  offCentre: {
    it: 'Pre-trattamento spento e baricentro lontano da 14: la rete non ha mai visto cifre così, la sua risposta non è affidabile.',
    en: 'Preprocessing is off and the center of mass is far from 14: the network has never seen digits like this, so its answer cannot be trusted.',
  },
  clipped: {
    it: 'Il disegno tocca il bordo del riquadro: quello che va oltre viene tagliato.',
    en: 'The drawing touches the edge of the square: whatever goes beyond it is cut off.',
  },

  // ---- Data states ----------------------------------------------------------------------------
  loadingModel: { it: 'Carico i pesi della rete…', en: 'Loading the network weights…' },
  loadErrorModel: { it: 'Non riesco a caricare i pesi della rete.', en: 'Cannot load the network weights.' },
  retry: { it: 'Riprova', en: 'Try again' },
  waiting: { it: 'In attesa dei pesi…', en: 'Waiting for the weights…' },

  // ---- Training panel -------------------------------------------------------------------------
  trainSummary: {
    it: 'Piccola CNN (5 994 parametri) addestrata con NumPy su {nTrain} cifre MNIST per {epochs} epoche. Accuratezza sulle {nTest} cifre del test: {acc}, cioè {errors} errori. Prima dell’addestramento: {acc0}.',
    en: 'A small CNN (5,994 parameters) trained with NumPy on {nTrain} MNIST digits for {epochs} epochs. Accuracy on the {nTest} test digits: {acc}, that is {errors} errors. Before training: {acc0}.',
  },
  trainShift: {
    it: 'Se le cifre del test vengono spostate di {d} pixel a destra l’accuratezza scende al {acc}: la rete è stata addestrata solo su cifre centrate.',
    en: 'If the test digits are shifted {d} pixels to the right, accuracy drops to {acc}: the network was only trained on centered digits.',
  },
  curveAria: {
    it: 'Accuratezza di addestramento e di test a ogni epoca, da {first} all’epoca 1 a {last} all’epoca {epochs}.',
    en: 'Training and test accuracy at each epoch, from {first} at epoch 1 to {last} at epoch {epochs}.',
  },
  curveX: { it: 'epoca', en: 'epoch' },
  curveY: { it: 'accuratezza (%)', en: 'accuracy (%)' },
  legendCurveTest: { it: 'Test', en: 'Test' },
  legendCurveTrain: { it: 'Addestramento', en: 'Training' },

  // ---- Charts ---------------------------------------------------------------------------------
  drawAria: {
    it: 'Area di disegno 280 per 280, sfondo nero. Disegna col mouse o col dito. Alternativa da tastiera: i pulsanti delle cifre di esempio. {state}',
    en: 'Drawing area, 280 by 280, black background. Draw with the mouse or a finger. Keyboard alternative: the sample digit buttons. {state}',
  },
  drawStateEmpty: { it: 'Per ora è vuota.', en: 'It is empty for now.' },
  drawStateInk: { it: 'La rete risponde {a} con il {pa}.', en: 'The network answers {a} with {pa}.' },
  inputAria: {
    it: 'Immagine 28 per 28 data alla rete, baricentro in colonna {x}, riga {y}.',
    en: 'The 28 by 28 image given to the network, center of mass at column {x}, row {y}.',
  },
  inputAriaEmpty: { it: 'Immagine 28 per 28 data alla rete: vuota.', en: 'The 28 by 28 image given to the network: empty.' },
  barAria: { it: 'Cifra {k}: {p}', en: 'Digit {k}: {p}' },
  probAria: { it: 'Probabilità delle dieci cifre', en: 'Probabilities of the ten digits' },
  previewHint: {
    it: 'Disegna una cifra (o cancella quella di esempio) e guarda le dieci barre: è una vera rete, nel tuo browser.',
    en: 'Draw a digit (or clear the sample) and watch the ten bars: it is a real network, running in your browser.',
  },
  previewCaption: { it: 'La rete risponde {a} con il {pa}', en: 'The network answers {a} with {pa}' },
  previewEmpty: { it: 'Disegna una cifra nel riquadro nero.', en: 'Draw a digit in the black square.' },

  // ---- Legend ---------------------------------------------------------------------------------
  legendBox: { it: 'Riquadro dell’inchiostro e baricentro', en: 'Ink box and center of mass' },
  legendMap: { it: 'Attivazione: buio = nulla, giallo = la più forte dello strato', en: 'Activation: dark = none, yellow = the strongest in the layer' },
  legendPositive: { it: 'Peso positivo del kernel', en: 'Positive kernel weight' },
  legendNegative: { it: 'Peso negativo del kernel', en: 'Negative kernel weight' },
  legendBar: { it: 'Probabilità della cifra più probabile', en: 'Probability of the most probable digit' },
  howToRead: {
    it: 'Il riquadro nero è il tuo disegno. Con il pre-trattamento acceso, un rettangolo arancione ne racchiude l’inchiostro: quel rettangolo viene ritagliato, scalato a 20 pixel sul lato lungo e centrato per baricentro in 28 × 28, come le cifre di MNIST (a destra, la cornice tratteggiata è il riquadro 20 × 20 e la croce è il baricentro). Le dieci barre sono le probabilità della softmax e sommano a 100%. Ogni mappa mostra dove un filtro si è acceso: buio = nessuna risposta, giallo = la risposta più forte di quello strato. Nel kernel, arancione = peso positivo (il filtro cerca inchiostro lì), blu = peso negativo (cerca assenza di inchiostro).',
    en: 'The black square is your drawing. With preprocessing on, an orange rectangle encloses its ink: that rectangle is cropped, scaled so its longer side is 20 pixels and placed in 28 × 28 by center of mass, like the MNIST digits (on the right, the dashed frame is the 20 × 20 box and the cross is the center of mass). The ten bars are the softmax probabilities and add up to 100%. Each map shows where a filter lit up: dark = no response, yellow = the strongest response of that layer. In the kernel, orange = positive weight (the filter looks for ink there), blue = negative weight (it looks for the absence of ink).',
  },
} as const;
