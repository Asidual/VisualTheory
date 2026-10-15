import type { Lang, LangText } from '../../i18n';
import type { DatasetId } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori misurati', en: 'Measured values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  dataTitle: { it: 'Dati', en: 'Data' },
  runTitle: { it: 'Avanzamento', en: 'Progress' },
  barsTitle: { it: 'Varianza spiegata', en: 'Variance explained' },

  panelCloud: { it: 'Dati originali in 3D', en: 'Original data in 3D' },
  panelComponents: { it: 'Prime tre componenti principali', en: 'First three principal components' },
  panelMap: { it: 'Mappa in 2D', en: '2D map' },
  mapChoice: { it: 'Mappa mostrata', en: 'Map shown' },
  viewPca: { it: 'PCA', en: 'PCA' },
  viewTsne: { it: 't-SNE', en: 't-SNE' },
  dragHint: { it: 'Trascina il grafico (o usa i cursori) per ruotare; tocca un punto per sceglierlo come punto di prova.', en: 'Drag the chart (or use the sliders) to rotate; tap a point to make it the probe point.' },
  umapNote: { it: 'Il laboratorio non calcola UMAP: se ne parla solo nella teoria.', en: 'The lab does not compute UMAP: it is only explained in the theory.' },
  noAxesNote: { it: 'Gli assi di una mappa t-SNE non hanno significato.', en: 'The axes of a t-SNE map mean nothing.' },

  clustersBtn: { it: 'Tre ammassi', en: 'Three clusters' },
  digitsBtn: { it: 'Cifre MNIST', en: 'MNIST digits' },

  thin: { it: 'Spessore σ₃ dell’asse sottile', en: 'Thickness σ₃ of the thin axis' },
  noise: { it: 'Rumore del foglio (dev. std.)', en: 'Sheet noise (std. dev.)' },
  perplexity: { it: 'Perplessità', en: 'Perplexity' },
  yaw: { it: 'Rotazione della vista', en: 'View rotation' },
  pitch: { it: 'Inclinazione della vista', en: 'View tilt' },
  probe: { it: 'Punto di prova (indice)', en: 'Probe point (index)' },
  highlight: { it: 'Evidenzia', en: 'Highlight' },
  highlightAll: { it: 'Tutti', en: 'All' },
  perplexityCapped: { it: 'Con {n} punti la perplessità efficace è al massimo {max}.', en: 'With {n} points the effective perplexity is at most {max}.' },

  mnistCredit: { it: 'Cifre: MNIST (LeCun, Cortes e Burges), le prime 600 del test set, con i pixel a 16 livelli di grigio.', en: 'Digits: MNIST (LeCun, Cortes and Burges), the first 600 of the test set, with the pixels at 16 gray levels.' },
  geometryHint: {
    it: 'Rapporto tra i raggi dell’ammasso largo B e dello stretto A, e tra le distanze B–C e A–B: nella mappa mostrata e, tra parentesi, nei dati.',
    en: 'Ratio of the radii of the wide cluster B and the tight one A, and of the distances B–C and A–B: in the map shown and, in parentheses, in the data.',
  },
  loading: { it: 'Caricamento delle cifre…', en: 'Loading the digits…' },
  loadError: { it: 'Non riesco a caricare le cifre.', en: 'Could not load the digits.' },
  retry: { it: 'Riprova', en: 'Try again' },
  computing: { it: 'Calcolo in corso…', en: 'Computing…' },
  computingTsne: { it: 'Calcolo di t-SNE in corso, la mappa comparirà alla fine…', en: 'Computing t-SNE, the map will appear when it ends…' },

  // status line
  statusPca: {
    it: 'PCA: la PC1 spiega il {pc1} % della varianza e la PC2 il {pc2} %, insieme il {both} %. Dei 10 vicini veri di ogni punto, il {nn} % è ancora tra i 10 più vicini nella mappa.',
    en: 'PCA: PC1 explains {pc1} % of the variance and PC2 {pc2} %, together {both} %. Of the 10 true neighbors of each point, {nn} % are still among its 10 nearest in the map.',
  },
  statusTsneStart: {
    it: 't-SNE: iterazione 0, la mappa di partenza è la PCA. Premi Avvia, oppure fai un passo.',
    en: 't-SNE: iteration 0, the starting map is the PCA one. Press Play, or take a step.',
  },
  statusTsne: {
    it: 't-SNE: iterazione {t} di {total}, KL {kl}. Dei 10 vicini veri di ogni punto, il {nn} % è tra i 10 più vicini nella mappa.',
    en: 't-SNE: iteration {t} of {total}, KL {kl}. Of the 10 true neighbors of each point, {nn} % are among its 10 nearest in the map.',
  },
  statusTsneDone: {
    it: 't-SNE finito: {total} iterazioni, KL {kl}. Dei 10 vicini veri di ogni punto, il {nn} % è tra i 10 più vicini nella mappa (PCA: {pca} %).',
    en: 't-SNE finished: {total} iterations, KL {kl}. Of the 10 true neighbors of each point, {nn} % are among its 10 nearest in the map (PCA: {pca} %).',
  },
  statusWaiting: { it: 'Attendo i dati…', en: 'Waiting for the data…' },
  probeLine: {
    it: 'Punto di prova {i}: {k} dei suoi 10 vicini veri sono tra i 10 più vicini nella mappa mostrata.',
    en: 'Probe point {i}: {k} of its 10 true neighbors are among its 10 nearest in the map shown.',
  },

  // charts
  cloudAria: {
    it: '{what}: {n} punti in 3D, vista ruotata di {yaw}° con inclinazione {pitch}°. I colori sono quelli della mappa 2D.',
    en: '{what}: {n} points in 3D, view rotated by {yaw}° with tilt {pitch}°. The colors are the ones of the 2D map.',
  },
  mapAriaPca: {
    it: 'Mappa PCA di {n} punti: i punti sulle prime due componenti principali. Vicini conservati: {nn} %.',
    en: 'PCA map of {n} points: the points on the first two principal components. Neighbors kept: {nn} %.',
  },
  mapAriaTsne: {
    it: 'Mappa t-SNE di {n} punti all’iterazione {t}. Vicini conservati: {nn} %.',
    en: 't-SNE map of {n} points at iteration {t}. Neighbors kept: {nn} %.',
  },
  barsAria: { it: 'Quota di varianza spiegata da ciascuna delle prime tre componenti principali', en: 'Share of the variance explained by each of the first three principal components' },
  barsRest: { it: 'altre', en: 'rest' },

  // legend
  legendProbe: { it: 'Anello grande: il punto di prova', en: 'Large ring: the probe point' },
  legendNeighbours: { it: 'Anelli piccoli: i suoi 10 vicini veri nello spazio originale', en: 'Small rings: its 10 true neighbors in the original space' },
  legendAxes: { it: 'Linee con etichetta PC: le direzioni principali (lunghezza = due deviazioni standard)', en: 'Lines labeled PC: the principal directions (length = two standard deviations)' },
  colourCloud: { it: 'Colore: posizione lungo l’asse più lungo, dal viola al giallo (uguale nei due grafici)', en: 'Color: position along the longest axis, from purple to yellow (the same in both charts)' },
  colourRoll: { it: 'Colore: posizione lungo il foglio, dal viola al giallo (uguale nei due grafici)', en: 'Color: position along the sheet, from purple to yellow (the same in both charts)' },
  colourClasses: { it: 'Colore: la classe del punto (vedi l’elenco sotto i grafici)', en: 'Color: the class of the point (see the key under the charts)' },
  howToRead: {
    it: 'A sinistra ci sono i dati originali in 3D (per le cifre, che hanno 784 dimensioni, le prime tre componenti principali); a destra la mappa in 2D, con PCA o t-SNE. Il punto di prova (anello grande) e i suoi 10 vicini veri (anelli piccoli) si vedono in entrambi: in una buona mappa i vicini stanno vicini al punto. «NN» è la quota di vicini veri conservati; «class» la quota di vicini nella mappa con la stessa classe. In una mappa t-SNE gli assi, le dimensioni degli ammassi e le distanze tra ammassi non si possono leggere.',
    en: 'On the left is the original data in 3D (for the digits, which have 784 dimensions, the first three principal components); on the right the 2D map, with PCA or t-SNE. The probe point (large ring) and its 10 true neighbors (small rings) show in both: in a good map the neighbors sit close to the point. “NN” is the share of true neighbors kept; “class” is the share of neighbors in the map with the same class. In a t-SNE map the axes, the sizes of the clusters and the distances between clusters cannot be read.',
  },

  // preview
  previewSlider: { it: 'Iterazione t di t-SNE', en: 't-SNE iteration t' },
  previewStatus: {
    it: 'Iterazione {t} di {total}: il foglio arrotolato («swiss roll») visto da t-SNE. Il colore è la posizione lungo il foglio.',
    en: 'Iteration {t} of {total}: the swiss roll as seen by t-SNE. The color is the position along the sheet.',
  },
  previewComputing: { it: 'Calcolo in corso…', en: 'Computing…' },
  previewHint: {
    it: 'All’iterazione 0 la mappa è la PCA, con i colori mescolati: trascina il cursore per vedere t-SNE srotolare il foglio.',
    en: 'At iteration 0 the map is the PCA one, with the colors mixed: drag the slider to watch t-SNE unroll the sheet.',
  },
  previewAria: {
    it: 'Mappa 2D di 500 punti di un foglio arrotolato all’iterazione {t} di t-SNE: partendo dalla PCA, con i colori mescolati, il foglio si srotola. Vicini conservati: {nn} %.',
    en: '2D map of 500 points of a rolled-up sheet at t-SNE iteration {t}: starting from PCA, with mixed colors, the sheet unrolls. Neighbors kept: {nn} %.',
  },
} as const satisfies Record<string, LangText>;

export const datasetTitles: Record<DatasetId, LangText> = {
  cloud: { it: 'una nuvola allungata', en: 'an elongated cloud' },
  roll: { it: 'un foglio arrotolato', en: 'a rolled-up sheet' },
  clusters: { it: 'tre ammassi', en: 'three clusters' },
  digits: { it: 'le cifre MNIST', en: 'the MNIST digits' },
};

/** Names of the classes of a labelled data set. */
export function className(dataset: DatasetId, index: number): string {
  if (dataset === 'clusters') return ['A (σ 0.3)', 'B (σ 1.2)', 'C (σ 0.6)'][index] ?? String(index);
  return String(index);
}
