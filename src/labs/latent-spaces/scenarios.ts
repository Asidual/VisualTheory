import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { DatasetId } from './model';

export type View = 'pca' | 'tsne';

/** The state a scenario or a guided prompt can set. */
export interface LsParams {
  dataset: DatasetId;
  /** Which 2D map is shown: the PCA one or the t-SNE one. */
  view: View;
  /** t-SNE perplexity (capped at a third of the number of points). */
  perplexity: number;
  /** Standard deviation along the thin axis of the cloud (easy). */
  thin: number;
  /** Standard deviation of the noise added to the swiss roll (medium). */
  noise: number;
  /** Index of the probe point whose 10 true neighbours are ringed in both views. */
  probe: number;
}

/** What a guided prompt claims; scenarios.test.ts checks every claim against the model. */
export type PromptExpectation =
  /** Variance shares (as fractions) of PC1, PC2, PC3 of the cloud, rounded to 0.1 %. */
  | { kind: 'shares'; pc1: number; pc2: number; pc3: number }
  /** PC2 points along the third generating axis of the cloud (the one the slider scales). */
  | { kind: 'secondAxisIsThird' }
  /**
   * Share of the 10 true neighbours kept (percent, rounded) by the PCA map (exact: PCA is deterministic), and a lower bound
   * for the final t-SNE map of the roll.
   * Every t-SNE number is declared as "about" with a tolerance: t-SNE is chaotic, and the last bit of Math.log/Math.exp
   * differs between Node and the browsers, so the exact digits seen in the browser are not those of the tests.
   */
  | { kind: 'rollNeighbours'; pca: number; tsneAbove: number }
  /** After the run, share of neighbours kept by t-SNE for the noisy roll (about, +/- TSNE_TOLERANCE), by PCA (exact) and a lower bound for the clean roll. */
  | { kind: 'rollNoisy'; tsneAbout: number; pca: number; cleanAbove: number }
  /** Ratio of the RMS radii (wide / tight cluster) in the final map (about, +/- 0.1), and the true ratio of the sigmas. */
  | { kind: 'clusterRadius'; ratioAbout: number; truth: number }
  /** Ratio (distance B-C) / (distance A-B) between cluster centroids in the final map (within [min, max]), and in the data. */
  | { kind: 'clusterGaps'; min: number; max: number; truth: number }
  /** Same, with the ratio about `ratioAbout` (+/- 1.5), plus the share of neighbours kept in the final map and with perplexity 30 (percent, about). */
  | { kind: 'clusterGapsKept'; ratioAbout: number; truth: number; keptAbout: number; keptAt30About: number }
  /** Digits: variance explained by PC1+PC2 (percent), share of the 10 nearest with the same digit (PCA exact, t-SNE about) and 10-NN kept (PCA exact, t-SNE about), in percent. */
  | { kind: 'digits'; pc12: number; samePca: number; sameTsneAbout: number; keptPca: number; keptTsneAbout: number };

/** How far (percentage points) a t-SNE share may be from the "about" value a text announces: more than the spread between engines. */
export const TSNE_TOLERANCE = 5;

export interface LsPrompt extends GuidedPromptData<LsParams> {
  expect: PromptExpectation;
}

export type LsScenario = ScenarioData<LsParams, LsPrompt> & {
  /** The slider that comes first in the controls. */
  primary: 'thin' | 'noise' | 'perplexity';
};

export const PERPLEXITY_STEPS = { min: 2, max: 100, step: 1 } as const;

const base: LsParams = { dataset: 'cloud', view: 'pca', perplexity: 30, thin: 0.8, noise: 0.05, probe: 0 };

/** The first rows of the three clusters (indices 0-99 A, 100-199 B, 200-299 C): the probe is a point of the wide cluster. */
export const scenarios: LsScenario[] = [
  {
    id: 'easy',
    primary: 'thin',
    title: { it: "L'ombra che perde meno", en: 'The shadow that loses least' },
    description: {
      it: "Una nuvola di punti in 3D è allungata come un sigaro schiacciato. La PCA cerca il piano su cui proiettarla perdendo meno varianza possibile: le sue due direzioni principali. Muovi lo spessore σ₃ dell'asse più sottile e guarda quanta varianza restano a spiegare le prime due componenti.",
      en: 'A 3D cloud of points is stretched like a flattened cigar. PCA looks for the plane that keeps as much variance as possible: its two main directions. Move the thickness σ₃ of the thinnest axis and watch how much variance the first two components still explain.',
    },
    params: { ...base, dataset: 'cloud', view: 'pca', thin: 0.8 },
    prompts: [
      {
        text: { it: "Schiaccia l'asse sottile: porta lo spessore σ₃ a 0.3.", en: 'Squash the thin axis: set the thickness σ₃ to 0.3.' },
        apply: { thin: 0.3, view: 'pca' },
        explanation: {
          it: "Le tre varianze sono 9, 2.25 e 0.09. La PC1 ne tiene il 79.4 %, la PC2 il 19.8 %, insieme il 99.2 %: la mappa 2D è un'ombra quasi fedele della nuvola, perché quasi tutta la varianza sta sul piano delle prime due componenti.",
          en: 'The three variances are 9, 2.25 and 0.09. PC1 keeps 79.4 %, PC2 keeps 19.8 %, together 99.2 %: the 2D map is an almost faithful shadow of the cloud, because nearly all the variance lies in the plane of the first two components.',
        },
        expect: { kind: 'shares', pc1: 0.794, pc2: 0.198, pc3: 0.008 },
      },
      {
        text: { it: 'Gonfia la nuvola: porta σ₃ a 1.5, come la deviazione standard del secondo asse.', en: 'Puff the cloud up: set σ₃ to 1.5, the same as the standard deviation of the second axis.' },
        apply: { thin: 1.5, view: 'pca' },
        explanation: {
          it: 'Ora la PC2 e la PC3 hanno la stessa varianza, 16.7 % ciascuna, mentre la PC1 ne ha il 66.7 %. Con due autovalori uguali non esiste un secondo asse «migliore»: qualunque direzione nel loro piano va bene, e la PCA ne sceglie una per caso. La mappa 2D lascia fuori un sesto della varianza (16.7 %) e non può fare meglio.',
          en: 'Now PC2 and PC3 have the same variance, 16.7 % each, while PC1 has 66.7 %. With two equal eigenvalues there is no "best" second axis: any direction in their plane is as good, and PCA picks one by chance. The 2D map leaves out a sixth of the variance (16.7 %) and cannot do better.',
        },
        expect: { kind: 'shares', pc1: 0.667, pc2: 0.167, pc3: 0.167 },
      },
      {
        text: { it: 'Fai crescere ancora: σ₃ = 2, più del secondo asse (1.5).', en: 'Grow it further: σ₃ = 2, more than the second axis (1.5).' },
        apply: { thin: 2, view: 'pca' },
        explanation: {
          it: "Le varianze sono 9, 4 e 2.25: PC1 59.0 %, PC2 26.2 %, PC3 14.8 %. La seconda componente è diventata l'asse che prima era il più sottile: la PCA ordina le direzioni per varianza, non nell'ordine in cui le avevi definite, e tiene le due più grandi.",
          en: 'The variances are 9, 4 and 2.25: PC1 59.0 %, PC2 26.2 %, PC3 14.8 %. The second component is now the axis that used to be the thinnest: PCA ranks directions by variance, not in the order you defined them, and keeps the two largest.',
        },
        expect: { kind: 'secondAxisIsThird' },
      },
    ],
  },
  {
    id: 'medium',
    primary: 'noise',
    title: { it: 'Un foglio arrotolato', en: 'A rolled-up sheet' },
    description: {
      it: "I punti stanno su un foglio arrotolato (il «swiss roll»): una superficie a 2 dimensioni piegata in 3D. Il colore è la posizione lungo il foglio, dal viola al giallo. La PCA può solo proiettare su un piano; t-SNE prova a tenere vicini i punti che erano vicini. Lo spazio ha 3 dimensioni ma i dati ne usano 2: è l'ipotesi della varietà.",
      en: 'The points lie on a rolled-up sheet (the "swiss roll"): a 2-dimensional surface folded in 3D. The color is the position along the sheet, from purple to yellow. PCA can only project onto a plane; t-SNE tries to keep close the points that were close. The space has 3 dimensions but the data use 2: that is the manifold hypothesis.',
    },
    params: { ...base, dataset: 'roll', view: 'pca', noise: 0.05, probe: 250 },
    prompts: [
      {
        text: { it: 'Guarda la mappa PCA: i colori si mescolano.', en: 'Look at the PCA map: the colors mix.' },
        apply: { dataset: 'roll', view: 'pca', noise: 0.05 },
        explanation: {
          it: 'Proiettare su un piano schiaccia gli strati del rotolo uno sull\'altro: punti lontani lungo il foglio finiscono vicini, e i colori si mescolano. Dei 10 vicini veri di ogni punto, solo il 56 % è ancora tra i 10 più vicini nella mappa PCA. Se la strategia è «tieni le direzioni di massima varianza», un foglio arrotolato è il caso peggiore.',
          en: 'Projecting onto a plane squashes the layers of the roll onto each other: points far apart along the sheet end up close, and the colors mix. Of the 10 true neighbors of each point, only 56 % are still among its 10 nearest in the PCA map. If the strategy is "keep the directions of largest variance", a rolled-up sheet is the worst case.',
        },
        expect: { kind: 'rollNeighbours', pca: 56, tsneAbove: 80 },
      },
      {
        text: { it: 'Passa a t-SNE e lascia finire la corsa (500 iterazioni).', en: 'Switch to t-SNE and let the run finish (500 iterations).' },
        apply: { dataset: 'roll', view: 'tsne', noise: 0.05 },
        explanation: {
          it: 'Alla fine della corsa oltre l\'80 % dei vicini veri è conservato (contro il 56 % della PCA), e i colori seguono quasi la sequenza del foglio: t-SNE ha «srotolato» il rotolo, perché guarda solo chi è vicino a chi. Può però spezzare il foglio in pezzi: la disposizione globale dei pezzi non va letta.',
          en: 'When the run ends, over 80 % of the true neighbors are kept (against 56 % for PCA) and the colors nearly follow the sequence of the sheet: t-SNE has "unrolled" the roll, because it only looks at who is close to whom. It can, however, cut the sheet into pieces: the global arrangement of the pieces should not be read.',
        },
        expect: { kind: 'rollNeighbours', pca: 56, tsneAbove: 80 },
      },
      {
        text: { it: 'Ispessisci il foglio: rumore 0.6, con t-SNE.', en: 'Thicken the sheet: noise 0.6, with t-SNE.' },
        apply: { dataset: 'roll', view: 'tsne', noise: 0.6 },
        explanation: {
          it: 'Con rumore 0.6 gli strati del rotolo si toccano: i dati non stanno più su una superficie sottile. A fine corsa t-SNE conserva circa due terzi dei vicini (era oltre l\'80 %) e la PCA il 36 %. Con meno struttura da scoprire, nessun metodo può tenere insieme i vicini.',
          en: 'With noise 0.6 the layers of the roll touch: the data no longer lie on a thin surface. When the run ends t-SNE keeps about two thirds of the neighbors (it was over 80 %) and PCA keeps 36 %. With less structure to discover, no method can hold the neighbors together.',
        },
        expect: { kind: 'rollNoisy', tsneAbout: 67, pca: 36, cleanAbove: 80 },
      },
    ],
  },
  {
    id: 'hard',
    primary: 'perplexity',
    title: { it: 'Le trappole delle mappe', en: 'Map pitfalls' },
    description: {
      it: 'Tre ammassi gaussiani di dimensioni e distanze diverse, poi le cifre MNIST. t-SNE è ottimo per esplorare, ma nella mappa le dimensioni degli ammassi e le distanze tra ammassi non sono misure, e dipendono dalla perplessità (Wattenberg e altri, 2016).',
      en: 'Three Gaussian clusters of different sizes and distances, then the MNIST digits. t-SNE is great for exploring, but in the map the sizes of the clusters and the distances between clusters are not measurements, and they depend on the perplexity (Wattenberg et al., 2016).',
    },
    params: { ...base, dataset: 'clusters', view: 'tsne', perplexity: 30, probe: 150 },
    prompts: [
      {
        text: { it: 'Perplessità 30: confronta le dimensioni degli ammassi.', en: 'Perplexity 30: compare the sizes of the clusters.' },
        apply: { dataset: 'clusters', view: 'tsne', perplexity: 30 },
        explanation: {
          it: 'Le deviazioni standard dei tre ammassi sono 0.3, 1.2 e 0.6: il più largo è 4 volte il più stretto. Nella mappa i raggi sono quasi uguali (rapporto circa 1). t-SNE adatta la larghezza dei suoi gaussiani alla densità locale, quindi ammassi densi e radi appaiono grandi uguale: la dimensione di un ammasso nella mappa non misura niente.',
          en: 'The standard deviations of the three clusters are 0.3, 1.2 and 0.6: the widest is 4 times the tightest. In the map the radii are almost equal (ratio about 1). t-SNE adapts the width of its Gaussians to the local density, so dense and sparse clusters look equally big: the size of a cluster in the map measures nothing.',
        },
        expect: { kind: 'clusterRadius', ratioAbout: 1, truth: 4 },
      },
      {
        text: { it: 'Perplessità 5: confronta le distanze tra gli ammassi.', en: 'Perplexity 5: compare the distances between the clusters.' },
        apply: { dataset: 'clusters', view: 'tsne', perplexity: 5 },
        explanation: {
          it: 'Nei dati la distanza tra B e C è 2.4 volte quella tra A e B (12.4 contro 5.1). Con perplessità 5 la mappa dice quasi l\'opposto: B–C non risulta più lungo di A–B (rapporto B–C su A–B tra 0.5 e 1, il valore esatto dipende dai dettagli numerici del browser). Tra ammassi ben separati t-SNE non ha informazione su quanto stiano lontani, e le distanze dipendono dal punto di partenza e dai parametri.',
          en: 'In the data the distance between B and C is 2.4 times that between A and B (12.4 against 5.1). With perplexity 5 the map says almost the opposite: B–C does not look longer than A–B (ratio B–C over A–B between 0.5 and 1, the exact value depends on the numerical details of the browser). Between well-separated clusters t-SNE has no information about how far apart they are, and the distances depend on the starting point and on the parameters.',
        },
        expect: { kind: 'clusterGaps', min: 0.4, max: 1.1, truth: 2.43 },
      },
      {
        text: { it: 'Perplessità 100, il massimo per 300 punti.', en: 'Perplexity 100, the maximum for 300 points.' },
        apply: { dataset: 'clusters', view: 'tsne', perplexity: 100 },
        explanation: {
          it: 'Stessi dati, stesso algoritmo, solo la perplessità cambia: ora B–C è circa 5 volte A–B (nei dati 2.4), con A e B molto vicini. Con perplessità alta ogni punto «guarda» un terzo di tutti i punti, e la mappa conserva solo circa il 53 % dei 10 vicini (contro circa due terzi con perplessità 30): i vicini locali vanno persi.',
          en: 'Same data, same algorithm, only the perplexity changes: now B–C is about 5 times A–B (in the data 2.4), with A and B very close. With a high perplexity each point "looks at" a third of all the points, and the map keeps only about 53 % of the 10 neighbors (against about two thirds with perplexity 30): the local neighbors are lost.',
        },
        expect: { kind: 'clusterGapsKept', ratioAbout: 5, truth: 2.43, keptAbout: 53, keptAt30About: 67 },
      },
      {
        text: { it: 'Passa alle cifre MNIST: PCA contro t-SNE.', en: 'Switch to the MNIST digits: PCA against t-SNE.' },
        apply: { dataset: 'digits', view: 'tsne', perplexity: 30, probe: 0 },
        explanation: {
          it: 'Sono 600 cifre da 784 pixel. La PC1 e la PC2 spiegano solo il 18.3 % della varianza, e nella mappa PCA solo il 36 % dei 10 punti più vicini ha la stessa cifra. A fine corsa t-SNE arriva a circa due terzi e le cifre formano isole (4 e 9 sono quelle che si mescolano di più). Con 784 dimensioni la varianza è sparsa in molte direzioni: una proiezione lineare su un piano ne tiene poca.',
          en: 'There are 600 digits of 784 pixels. PC1 and PC2 explain only 18.3 % of the variance, and in the PCA map only 36 % of the 10 nearest points show the same digit. When the run ends t-SNE reaches about two thirds and the digits form islands (4 and 9 are the ones that mix most). With 784 dimensions the variance is spread over many directions: a linear projection onto a plane keeps little of it.',
        },
        expect: { kind: 'digits', pc12: 18.3, samePca: 36, sameTsneAbout: 66, keptPca: 16, keptTsneAbout: 48 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): LsScenario {
  return scenarios.find((s) => s.id === id) ?? scenarios[0];
}

/** The preview: the swiss roll, t-SNE from the PCA map. */
export const PREVIEW = { dataset: 'roll' as DatasetId, perplexity: 30, noise: 0.05 };

/** First view of the 3D cloud of each data set: yaw and pitch in degrees. */
export const DEFAULT_VIEW: Record<DatasetId, { yaw: number; pitch: number }> = {
  cloud: { yaw: 25, pitch: 20 },
  roll: { yaw: 20, pitch: 55 },
  clusters: { yaw: 20, pitch: 25 },
  digits: { yaw: 25, pitch: 20 },
};
