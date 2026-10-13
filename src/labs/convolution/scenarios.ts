import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { DIAGONAL_KERNEL, presets, type ImageId, type Kernel, type Position } from './model';

export interface ConvParams {
  image: ImageId;
  kernel: Kernel;
  /** True convolution (kernel rotated by 180 degrees) instead of cross-correlation. */
  flip: boolean;
  /** Hidden kernel whose feature map the learner has to reproduce (hard scenario), or null. */
  target: Kernel | null;
  /** Output pixel (row, col) where the sliding window sits. */
  at: Position;
}

/** What a prompt promises will happen; checked by scenarios.test.ts. */
export type Claim =
  /** The output pixel under the window equals `value`. */
  | { kind: 'value'; value: number }
  /** The feature map is the image without its 1-pixel border. */
  | { kind: 'identity' }
  /** std(output flat region) / std(input flat region) is below `max` and/or above `min`. */
  | { kind: 'noise-ratio'; min?: number; max?: number }
  /** MSE against the target is within [min, max]; `energyTimes` = exactly that multiple of the target's mean square. */
  | { kind: 'error'; min?: number; max?: number; energyTimes?: number };

export interface ConvPrompt extends GuidedPromptData<ConvParams> {
  expect: Claim;
}

export type ConvScenario = ScenarioData<ConvParams, ConvPrompt>;

export const KERNEL_LIMIT = 9;

const negate = (k: Kernel): Kernel => k.map((v) => -v);

export const scenarios: ConvScenario[] = [
  {
    id: 'easy',
    title: { it: 'Il quadrato', en: 'The square' },
    description: {
      it: 'Un quadrato chiaro su sfondo scuro. Fai scorrere la finestra del kernel e guarda dove un kernel Sobel (derivata discreta) risponde: solo dove la luminosità cambia.',
      en: 'A bright square on a dark background. Slide the kernel window and see where a Sobel kernel (a discrete derivative) responds: only where the brightness changes.',
    },
    params: { image: 'square', kernel: presets.sobelX, flip: false, target: null, at: [6, 6] },
    prompts: [
      {
        text: {
          it: 'Con Sobel x porta la finestra sul bordo sinistro del quadrato (riga 6, colonna 3).',
          en: 'With Sobel x, move the window onto the left edge of the square (row 6, column 3).',
        },
        apply: { kernel: presets.sobelX, at: [6, 3] },
        explanation: {
          it: 'Le tre colonne della finestra valgono 0.1, 0.1, 0.9. Ogni riga dà −1·0.1 + 0·0.1 + 1·0.9 = 0.8, e le tre righe pesano 1, 2, 1: 0.8·(1 + 2 + 1) = 3.2. Passare da scuro a chiaro verso destra dà un valore positivo e grande.',
          en: 'The three columns of the window hold 0.1, 0.1, 0.9. Each row gives −1·0.1 + 0·0.1 + 1·0.9 = 0.8, and the three rows weigh 1, 2, 1: 0.8·(1 + 2 + 1) = 3.2. Going from dark to bright towards the right gives a large positive value.',
        },
        expect: { kind: 'value', value: 3.2 },
      },
      {
        text: {
          it: 'Ora sposta la finestra sul bordo destro (riga 6, colonna 9).',
          en: 'Now move the window onto the right edge (row 6, column 9).',
        },
        apply: { kernel: presets.sobelX, at: [6, 9] },
        explanation: {
          it: 'Le colonne sono 0.9, 0.9, 0.1: ogni riga dà −0.9 + 0.1 = −0.8 e il totale è −3.2. Lo stesso kernel ora passa da chiaro a scuro e risponde con il segno opposto: Sobel x distingue i due versi del bordo.',
          en: 'The columns hold 0.9, 0.9, 0.1: each row gives −0.9 + 0.1 = −0.8 and the total is −3.2. The same kernel now goes from bright to dark and answers with the opposite sign: Sobel x tells the two directions of the edge apart.',
        },
        expect: { kind: 'value', value: -3.2 },
      },
      {
        text: {
          it: 'Porta la finestra in una zona uniforme, in alto (riga 1, colonna 6).',
          en: 'Move the window into a uniform area at the top (row 1, column 6).',
        },
        apply: { kernel: presets.sobelX, at: [1, 6] },
        explanation: {
          it: 'Tutti i nove pixel valgono 0.1, quindi il risultato è 0.1·(somma dei pesi) = 0.1·0 = 0. Un kernel i cui pesi sommano a zero non risponde mai a una zona uniforme: è il motivo per cui i rilevatori di bordi lasciano nero lo sfondo.',
          en: 'All nine pixels equal 0.1, so the result is 0.1·(sum of the weights) = 0.1·0 = 0. A kernel whose weights sum to zero never responds to a uniform area, which is why edge detectors leave the background black.',
        },
        expect: { kind: 'value', value: 0 },
      },
      {
        text: {
          it: 'Passa a Sobel y e porta la finestra sul bordo superiore (riga 3, colonna 6).',
          en: 'Switch to Sobel y and move the window onto the top edge (row 3, column 6).',
        },
        apply: { kernel: presets.sobelY, at: [3, 6] },
        explanation: {
          it: 'Sobel y è Sobel x ruotato di 90°: misura la variazione verticale. Le righe della finestra valgono 0.1, 0.1, 0.9 su tutte e tre le colonne, e il risultato è di nuovo 3.2. Sullo stesso bordo sinistro di prima, invece, darebbe 0: i bordi verticali sono invisibili a Sobel y.',
          en: 'Sobel y is Sobel x turned by 90°: it measures vertical change. The rows of the window hold 0.1, 0.1, 0.9 in all three columns, and the result is again 3.2. On the left edge of before it would give 0, instead: vertical edges are invisible to Sobel y.',
        },
        expect: { kind: 'value', value: 3.2 },
      },
      {
        text: {
          it: 'Prova il kernel identità: cosa diventa la mappa?',
          en: 'Try the identity kernel: what does the map become?',
        },
        apply: { kernel: presets.identity },
        explanation: {
          it: 'Un solo peso uguale a 1, al centro: ogni uscita copia il pixel centrale della finestra. La mappa è l’immagine senza la cornice di 1 pixel (16 × 16 diventa 14 × 14): la convoluzione senza padding consuma il bordo.',
          en: 'A single weight equal to 1, in the center: each output copies the center pixel of the window. The map is the image without its 1-pixel frame (16 × 16 becomes 14 × 14): convolution without padding eats the border.',
        },
        expect: { kind: 'identity' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Una scena rumorosa', en: 'A noisy scene' },
    description: {
      it: 'Un rettangolo, un disco e una barra diagonale con rumore casuale. Un kernel che somma i pixel vicini cancella il rumore, uno che esalta le differenze lo amplifica. Il numero da guardare è la deviazione standard del rumore in una zona di sfondo.',
      en: 'A rectangle, a disc and a diagonal bar with random noise. A kernel that adds up neighboring pixels cancels noise, one that boosts differences amplifies it. The number to watch is the standard deviation of the noise in a background area.',
    },
    params: { image: 'noisy', kernel: presets.identity, flip: false, target: null, at: [11, 10] },
    prompts: [
      {
        text: {
          it: 'Applica la sfocatura a scatola (box blur): quanto scende il rumore nello sfondo?',
          en: 'Apply the box blur: how much does the noise in the background drop?',
        },
        apply: { kernel: presets.box },
        explanation: {
          it: 'Ogni uscita è la media di 9 pixel con rumore indipendente: la deviazione standard si divide per √9 = 3 (in generale viene moltiplicata per ‖K‖ = 1/3). Nell’immagine passa da circa 0.11 a circa 0.04, un terzo. Il prezzo è che anche i bordi veri si sfocano.',
          en: 'Each output is the average of 9 pixels with independent noise: the standard deviation is divided by √9 = 3 (in general it is multiplied by ‖K‖ = 1/3). In the image it goes from about 0.11 to about 0.04, one third. The price is that real edges blur as well.',
        },
        expect: { kind: 'noise-ratio', max: 0.4 },
      },
      {
        text: {
          it: 'Prova la sfocatura gaussiana: il rumore scende altrettanto?',
          en: 'Try the Gaussian blur: does the noise drop as much?',
        },
        apply: { kernel: presets.gaussian },
        explanation: {
          it: 'La norma del kernel è ‖K‖ = √(36/256) = 0.375, poco più di 1/3: il rumore scende quasi come con il box. La differenza è che i pesi decrescono con la distanza dal centro, quindi i bordi vengono sfocati più dolcemente e senza il tipico effetto «a blocchi».',
          en: 'The kernel norm is ‖K‖ = √(36/256) = 0.375, a bit more than 1/3: noise drops almost as much as with the box. The difference is that the weights fall off with the distance from the center, so edges are blurred more gently and without the typical “blocky” look.',
        },
        expect: { kind: 'noise-ratio', max: 0.45 },
      },
      {
        text: {
          it: 'Ora applica il kernel di nitidezza (sharpen): cosa succede al rumore?',
          en: 'Now apply the sharpen kernel: what happens to the noise?',
        },
        apply: { kernel: presets.sharpen },
        explanation: {
          it: 'Il kernel ha pesi grandi e di segno opposto: ‖K‖ = √(1 + 1 + 1 + 1 + 25) = √29 ≈ 5.4, quindi il rumore indipendente viene moltiplicato per circa 5. Nell’immagine la deviazione standard passa da circa 0.11 a più di 0.5: «nitidezza» e rumore crescono insieme.',
          en: 'The kernel has large weights of opposite signs: ‖K‖ = √(1 + 1 + 1 + 1 + 25) = √29 ≈ 5.4, so independent noise is multiplied by about 5. In the image the standard deviation goes from about 0.11 to more than 0.5: “sharpness” and noise grow together.',
        },
        expect: { kind: 'noise-ratio', min: 4 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Trova il kernel nascosto', en: 'Find the hidden kernel' },
    description: {
      it: 'A destra vedi la mappa prodotta da un kernel nascosto. Modifica i nove pesi finché la tua mappa le somiglia: l’errore quadratico medio (MSE) deve arrivare a 0. È proprio quello che fa l’addestramento di una CNN, solo che lo fa con il gradiente.',
      en: 'On the right you see the map produced by a hidden kernel. Edit the nine weights until your map matches it: the mean squared error (MSE) must reach 0. This is exactly what training a CNN does, except that it uses the gradient.',
    },
    params: { image: 'shapes', kernel: presets.identity, flip: false, target: DIAGONAL_KERNEL, at: [6, 6] },
    prompts: [
      {
        text: {
          it: 'Parti da Sobel x: quanto ci si avvicina al bersaglio?',
          en: 'Start from Sobel x: how close does it get to the target?',
        },
        apply: { kernel: presets.sobelX },
        explanation: {
          it: 'L’errore scende da circa 0.87 (identità) a circa 0.44: Sobel x vede i bordi verticali, e il bersaglio ne contiene, ma risponde anche ai bordi diagonali con un segno diverso. Serve un kernel con pesi positivi in alto a destra e negativi in basso a sinistra.',
          en: 'The error drops from about 0.87 (identity) to about 0.44: Sobel x sees vertical edges, and the target has some, but it also answers diagonal edges differently. We need a kernel with positive weights at the top right and negative weights at the bottom left.',
        },
        expect: { kind: 'error', min: 0.3, max: 0.5 },
      },
      {
        text: {
          it: 'Imposta i pesi (0, 1, 1 / −1, 0, 1 / −1, −1, 0).',
          en: 'Set the weights to (0, 1, 1 / −1, 0, 1 / −1, −1, 0).',
        },
        apply: { kernel: DIAGONAL_KERNEL },
        explanation: {
          it: 'È il kernel nascosto: un rilevatore di bordi diagonali. L’errore è esattamente 0 e le due mappe coincidono pixel per pixel. Il kernel è antisimmetrico rispetto al centro (ogni peso è l’opposto di quello simmetrico) e i suoi pesi sommano a zero.',
          en: 'This is the hidden kernel: a diagonal edge detector. The error is exactly 0 and the two maps coincide pixel by pixel. The kernel is antisymmetric about its center (each weight is the opposite of its mirror weight) and its weights sum to zero.',
        },
        expect: { kind: 'error', max: 1e-12 },
      },
      {
        text: {
          it: 'Con gli stessi pesi, attiva la convoluzione vera (kernel ribaltato).',
          en: 'With the same weights, turn on true convolution (flipped kernel).',
        },
        apply: { kernel: DIAGONAL_KERNEL, flip: true },
        explanation: {
          it: 'Ribaltare di 180° questo kernel lo trasforma nel suo opposto (−K), quindi la mappa cambia segno e l’errore diventa 4 volte l’energia media del bersaglio: (2Y)² = 4Y². Convoluzione e correlazione incrociata coincidono solo per kernel simmetrici.',
          en: 'Rotating this kernel by 180° turns it into its opposite (−K), so the map changes sign and the error becomes 4 times the mean energy of the target: (2Y)² = 4Y². Convolution and cross-correlation coincide only for symmetric kernels.',
        },
        expect: { kind: 'error', min: 1, energyTimes: 4 },
      },
      {
        text: {
          it: 'Lascia la convoluzione vera attiva e usa i pesi opposti (0, −1, −1 / 1, 0, −1 / 1, 1, 0).',
          en: 'Keep true convolution on and use the opposite weights (0, −1, −1 / 1, 0, −1 / 1, 1, 0).',
        },
        apply: { kernel: negate(DIAGONAL_KERNEL), flip: true },
        explanation: {
          it: 'Il ribaltamento di −K è K, quindi la finestra scorre con il kernel nascosto e l’errore torna a 0. In una CNN questo non ha alcun peso: i pesi sono appresi, e la rete trova da sola la versione già ribaltata. Per questo le librerie implementano direttamente la correlazione incrociata.',
          en: 'The flip of −K is K, so the window slides with the hidden kernel and the error returns to 0. In a CNN this does not matter: the weights are learned, and the network finds the already-flipped version by itself. That is why libraries implement cross-correlation directly.',
        },
        expect: { kind: 'error', max: 1e-12 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): ConvScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
