import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ClassId, ImageId, PoolMode } from './model';

/** Everything the learner can change in the lab. */
export interface PoolParams {
  image: ImageId;
  pool: PoolMode;
  /** How many of the four fixed kernels are used (2 to 4). */
  kernels: number;
  /** Shift of the picture, in pixels to the right and down (0 to 2). */
  dx: number;
  dy: number;
  /** Channel whose maps are drawn (0-based). */
  channel: number;
  /** Cell (row, column) of the pooled map whose 2x2 source window is highlighted. */
  pick: [number, number];
  /** Pipeline stage shown: 0 input, 1 convolution, 2 ReLU, 3 pooling, 4 flatten, 5 fully connected. */
  stage: number;
}

/** What a prompt promises will happen; checked by scenarios.test.ts. */
export type Claim =
  /** Largest value of the pooled map of channel `channel` (the vertical-edge channel is 0). */
  | { kind: 'pooled-peak'; value: number }
  /** The pooled cell `pick` equals `value`, and its 2x2 source window holds `window`. */
  | { kind: 'cell'; value: number; window: number[][] }
  /** Range of the values at the stage given by the prompt's `apply.stage`, then at the next stage. */
  | { kind: 'range'; first: [number, number]; second: [number, number] }
  /** Cells left unchanged by the shift, out of the cells that are non-zero in at least one version. */
  | { kind: 'stable'; map: [number, number]; pool: [number, number] }
  /** Predicted class and its probability (rounded to 2 decimals). */
  | { kind: 'class'; predicted: ClassId; prob: number }
  /** The pooled map of the picture shifted by 2 pixels is the unshifted pooled map moved by one cell. */
  | { kind: 'moves-one-cell' }
  /** Parameter counts of the little network. */
  | { kind: 'params'; conv: number; fc: number; total: number }
  /** Share of the parameters in the fully connected layer, in percent with one decimal: the little network, then LeNet-5. */
  | { kind: 'fc-share'; own: number; lenet: number };

export interface PoolPrompt extends GuidedPromptData<PoolParams> {
  expect: Claim;
}

export type PoolScenario = ScenarioData<PoolParams, PoolPrompt>;

const base: PoolParams = { image: 'plus', pool: 'max', kernels: 3, dx: 0, dy: 0, channel: 0, pick: [3, 3], stage: 5 };

export const scenarios: PoolScenario[] = [
  {
    id: 'easy',
    title: { it: 'Max o media', en: 'Max or average' },
    description: {
      it: 'Una croce e tre rilevatori di bordi. Dopo la ReLU, il pooling riassume ogni finestra 2 × 2 con un solo numero: il massimo oppure la media. Cambia il tipo di pooling e guarda come cambiano i valori dei bordi.',
      en: 'A cross and three edge detectors. After the ReLU, pooling summarizes every 2 × 2 window with a single number: the maximum or the average. Switch the pooling type and see how the edge values change.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Passa da max pooling ad average pooling e guarda il valore più grande della mappa del bordo verticale.',
          en: 'Switch from max pooling to average pooling and watch the largest value of the vertical-edge map.',
        },
        apply: { pool: 'avg' },
        explanation: {
          it: 'Con il massimo il bordo conserva il suo valore pieno, 3.2. Il bordo verticale largo due colonne cade a cavallo di due finestre, così ogni finestra ne contiene una sola colonna: la media di [0, 2.4; 0, 3.2] è 1.4. Il massimo dice «c’è un bordo forte qui», la media dice «quanto bordo c’è in media».',
          en: 'With the maximum the edge keeps its full value, 3.2. The vertical edge, two columns wide, straddles two windows, so each window holds only one of its columns: the average of [0, 2.4; 0, 3.2] is 1.4. The maximum says "there is a strong edge here", the average says "how much edge there is on average".',
        },
        expect: { kind: 'pooled-peak', value: 1.4 },
      },
      {
        text: {
          it: 'Con max pooling, seleziona la cella pooled alla riga 1, colonna 2 e leggi i quattro valori della sua finestra.',
          en: 'With max pooling, select the pooled cell at row 1, column 2 and read the four values of its window.',
        },
        apply: { pick: [1, 2] },
        explanation: {
          it: 'La finestra 2 × 2 che la genera contiene 0, 2.4, 0, 3.2 (il riquadro arancione sulla mappa ReLU). Il massimo è 3.2, e questo è il valore della cella. Gli altri tre valori sono stati scartati.',
          en: 'The 2 × 2 window it comes from holds 0, 2.4, 0, 3.2 (the orange square on the ReLU map). The maximum is 3.2, and that is the value of the cell. The other three values are discarded.',
        },
        expect: { kind: 'cell', value: 3.2, window: [[0, 2.4], [0, 3.2]] },
      },
      {
        text: {
          it: 'Porta lo slider dello stadio su «Convoluzione» e leggi il minimo e il massimo; poi passalo su «ReLU».',
          en: 'Move the stage slider to "Convolution" and read the minimum and maximum; then move it to "ReLU".',
        },
        apply: { stage: 1 },
        explanation: {
          it: 'Dopo la convoluzione i valori vanno da −3.2 a 3.2: il kernel verticale dà un valore positivo sul lato sinistro del tratto (da scuro a chiaro) e negativo sul destro. La ReLU azzera i negativi: l’intervallo diventa da 0 a 3.2, e di ogni tratto resta un solo bordo.',
          en: 'After the convolution the values run from −3.2 to 3.2: the vertical kernel gives a positive value on the left side of the stroke (dark to bright) and a negative one on the right. The ReLU zeroes the negatives: the range becomes 0 to 3.2, and only one edge of each stroke survives.',
        },
        expect: { kind: 'range', first: [-3.2, 3.2], second: [0, 3.2] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Uno spostamento di un pixel', en: 'A one-pixel shift' },
    description: {
      it: 'Sposta l’immagine di un pixel e confronta le mappe con quelle dell’immagine originale: i segni sulle mappe mostrano quali valori sono rimasti uguali. Con il «1» il max pooling ne conserva una frazione molto maggiore della mappa prima del pooling; con altre immagini il risultato può essere diverso.',
      en: 'Shift the image by one pixel and compare the maps with those of the original: the marks on the maps show which values stayed the same. With the "1", max pooling keeps a much larger fraction of them than the map before pooling; with other images the result can differ.',
    },
    params: { ...base, image: 'one', dx: 1, pick: [2, 3] },
    prompts: [
      {
        text: {
          it: 'Con max pooling e il «1» spostato di un pixel a destra, conta i valori che restano uguali.',
          en: 'With max pooling and the "1" shifted one pixel to the right, count the values that stay the same.',
        },
        apply: {},
        explanation: {
          it: 'Prima del pooling restano uguali 23 valori su 103 (22%); dopo il max pooling 20 su 38 (53%). Se il massimo di una finestra si sposta restando dentro la stessa finestra, l’uscita non cambia; cambia solo quando attraversa il bordo tra due finestre.',
          en: 'Before pooling 23 values out of 103 stay the same (22%); after max pooling 20 out of 38 (53%). If the maximum of a window moves but stays inside the same window, the output does not change; it changes only when it crosses the border between two windows.',
        },
        expect: { kind: 'stable', map: [23, 103], pool: [20, 38] },
      },
      {
        text: {
          it: 'Passa ad average pooling con lo stesso spostamento.',
          en: 'Switch to average pooling with the same shift.',
        },
        apply: { pool: 'avg' },
        explanation: {
          it: 'Restano uguali solo 3 valori su 38. Il bordo largo due colonne copre una colonna di una finestra e una dell’altra, o due colonne della stessa: la media dipende da quante colonne cadono nella finestra, quindi quasi ogni valore cambia, anche se di poco. Il massimo invece vede «il bordo c’è» in entrambi i casi.',
          en: 'Only 3 values out of 38 stay the same. The two-column edge covers one column of a window and one of the next, or two columns of the same: the average depends on how many columns fall in the window, so almost every value changes, even if only slightly. The maximum sees "the edge is there" in both cases.',
        },
        expect: { kind: 'stable', map: [23, 103], pool: [3, 38] },
      },
      {
        text: {
          it: 'Carica la diagonale «/» spostata di un pixel a destra e uno in basso, con max pooling: che classe prevede la rete?',
          en: 'Load the "/" diagonal shifted one pixel right and one pixel down, with max pooling: which class does the network predict?',
        },
        apply: { image: 'slash', dx: 1, dy: 1 },
        explanation: {
          it: 'Prevede ancora «/», con probabilità 0.80 (0.95 senza spostamento). Le feature pooled si spostano poco, e i pesi fatti a mano riconoscono ancora il prototipo.',
          en: 'It still predicts "/", with probability 0.80 (0.95 without the shift). The pooled features move little, and the hand-made weights still recognize the prototype.',
        },
        expect: { kind: 'class', predicted: 'slash', prob: 0.8 },
      },
      {
        text: {
          it: 'Lascia la diagonale spostata e passa ad average pooling.',
          en: 'Keep the shifted diagonal and switch to average pooling.',
        },
        apply: { image: 'slash', dx: 1, dy: 1, pool: 'avg' },
        explanation: {
          it: 'Ora la rete prevede «1» (probabilità 0.53) invece di «/»: con la media le feature pooled cambiano abbastanza da portarle più vicine al prototipo sbagliato. Lo stesso accade senza pooling. Attenzione: i pesi sono fatti a mano, non addestrati; mostra un meccanismo, non una misura di accuratezza.',
          en: 'The network now predicts "1" (probability 0.53) instead of "/": with the average the pooled features change enough to land closer to the wrong prototype. The same happens with no pooling at all. Careful: the weights are hand-made, not trained; this shows a mechanism, not a measure of accuracy.',
        },
        expect: { kind: 'class', predicted: 'one', prob: 0.53 },
      },
      {
        text: {
          it: 'Imposta lo spostamento orizzontale a 2 pixel, pari alla larghezza della finestra.',
          en: 'Set the horizontal shift to 2 pixels, equal to the window width.',
        },
        apply: { dx: 2 },
        explanation: {
          it: 'Cella per cella i valori pooled non sono più uguali (13 su 51), ma la mappa è la stessa di prima spostata di esattamente una cella. Il pooling dà invarianza solo per spostamenti più piccoli della finestra; per uno spostamento pari alla finestra la mappa si sposta di una cella (equivarianza, a risoluzione dimezzata).',
          en: 'Cell by cell the pooled values are no longer equal (13 out of 51), but the map is the same as before moved by exactly one cell. Pooling gives invariance only for shifts smaller than the window; for a shift equal to the window the map moves by one cell (equivariance, at half the resolution).',
        },
        expect: { kind: 'moves-one-cell' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Contare i parametri', en: 'Counting parameters' },
    description: {
      it: 'Il pooling non ha parametri, ma decide quanti ingressi ha lo strato completamente connesso. Cambia il numero di kernel e il tipo di pooling, e guarda dove stanno i parametri: nella rete piccola e in LeNet-5 quasi tutti sono nello strato finale.',
      en: 'Pooling has no parameters, but it decides how many inputs the fully connected layer has. Change the number of kernels and the pooling type, and see where the parameters live: in the little network and in LeNet-5 almost all of them sit in the final layer.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Porta i kernel da 3 a 4 e confronta i parametri della convoluzione con quelli dello strato finale.',
          en: 'Raise the kernels from 3 to 4 and compare the convolution parameters with those of the final layer.',
        },
        apply: { kernels: 4 },
        explanation: {
          it: 'La convoluzione passa da 30 a 40 parametri (4 · (9 + 1)), lo strato finale da 444 a 591 (3 · (4 · 49 + 1)): totale 631. Ogni kernel in più costa 10 parametri alla convoluzione e 147 allo strato finale, perché aggiunge 49 valori a ciascuna delle 3 classi.',
          en: 'The convolution goes from 30 to 40 parameters (4 · (9 + 1)), the final layer from 444 to 591 (3 · (4 · 49 + 1)): 631 in total. Each extra kernel costs 10 parameters in the convolution and 147 in the final layer, because it adds 49 values to each of the 3 classes.',
        },
        expect: { kind: 'params', conv: 40, fc: 591, total: 631 },
      },
      {
        text: {
          it: 'Togli il pooling (scegli «Nessuno») e guarda quanti parametri ha lo strato finale.',
          en: 'Turn pooling off (choose "None") and see how many parameters the final layer has.',
        },
        apply: { pool: 'none' },
        explanation: {
          it: 'Senza pooling il vettore appiattito ha 3 · 14 · 14 = 588 valori invece di 147, e lo strato finale ha 3 · (588 + 1) = 1767 parametri invece di 444: circa 4 volte di più, perché le mappe hanno il doppio di lato. La convoluzione resta a 30 parametri.',
          en: 'Without pooling the flattened vector has 3 · 14 · 14 = 588 values instead of 147, and the final layer has 3 · (588 + 1) = 1767 parameters instead of 444: about 4 times more, because the maps are twice as wide. The convolution stays at 30 parameters.',
        },
        expect: { kind: 'params', conv: 30, fc: 1767, total: 1797 },
      },
      {
        text: {
          it: 'Torna alla rete base (3 kernel, max pooling) e confronta la quota di parametri dello strato finale con quella di LeNet-5.',
          en: 'Go back to the base network (3 kernels, max pooling) and compare the share of parameters in the final layer with LeNet-5’s.',
        },
        apply: { kernels: 3, pool: 'max' },
        explanation: {
          it: 'Nella rete piccola lo strato finale ha il 93.7% dei parametri (444 su 474); in LeNet-5 il 95.8% (59 134 su 61 706). Le convoluzioni condividono i pesi su tutta l’immagine e costano poco; lo strato completamente connesso ha un peso per ogni coppia ingresso-uscita.',
          en: 'In the little network the final layer holds 93.7% of the parameters (444 out of 474); in LeNet-5 it holds 95.8% (59,134 out of 61,706). Convolutions share weights across the whole image and are cheap; the fully connected layer has one weight for every input-output pair.',
        },
        expect: { kind: 'fc-share', own: 93.7, lenet: 95.8 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): PoolScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
