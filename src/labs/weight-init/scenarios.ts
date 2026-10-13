import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { InitParams, Regime } from './model';

export interface WeightInitPrompt extends GuidedPromptData<InitParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    regime: Regime;
    /** Standard deviation of the last layer. */
    lastStd?: [min: number, max: number];
    /** Share of saturated (tanh) or silent (ReLU) units in the last layer. */
    flagged?: [min: number, max: number];
    /** Number of different active units in the last layer. */
    distinct?: [min: number, max: number];
  };
}

export type WeightInitScenario = ScenarioData<InitParams, WeightInitPrompt>;

export const scenarios: WeightInitScenario[] = [
  {
    id: 'easy',
    title: { it: 'Xavier con tanh', en: 'Xavier with tanh' },
    description: {
      it: 'Otto strati da 100 unità con attivazione tanh e pesi di Xavier: la varianza dei pesi è 1/100, quindi ogni strato lascia il segnale più o meno della stessa grandezza. La forma degli istogrammi resta una campana larga, strato dopo strato.',
      en: 'Eight layers of 100 units with tanh activation and Xavier weights: the variance of the weights is 1/100, so each layer leaves the signal about the same size. The histograms keep the shape of a wide bell, layer after layer.',
    },
    params: { init: 'xavier', activation: 'tanh', depth: 8, gain: 1 },
    prompts: [
      {
        text: { it: 'Porta la profondità a 10.', en: 'Raise the depth to 10.' },
        apply: { depth: 10 },
        explanation: {
          it: 'La deviazione standard scende lentamente (da 0.63 nel primo strato a 0.21 nel decimo, perché tanh schiaccia un po’ i valori) ma non crolla e nessuna unità satura. Con due strati in più il segnale è ancora ben leggibile.',
          en: 'The standard deviation falls slowly (from 0.63 in the first layer to 0.21 in the tenth, because tanh squashes the values a little) but does not collapse and no unit saturates. With two more layers the signal is still easy to read.',
        },
        expect: { regime: 'stable', lastStd: [0.2, 0.22], flagged: [0, 0.001], distinct: [100, 100] },
      },
      {
        text: { it: 'Passa all’inizializzazione N(0, 1).', en: 'Switch to the N(0, 1) initialization.' },
        apply: { init: 'normal' },
        explanation: {
          it: 'Con pesi di deviazione standard 1 e 100 ingressi, la somma pesata ha deviazione standard circa 10 e tanh la schiaccia a ±1: circa il 78% delle attivazioni è saturato in ogni strato. Gli istogrammi hanno due colonne alte ai lati e la derivata di tanh lì è quasi zero.',
          en: 'With weights of standard deviation 1 and 100 inputs, the weighted sum has standard deviation about 10 and tanh squashes it to ±1: about 78% of the activations are saturated in every layer. The histograms have two tall columns at the sides and the derivative of tanh there is almost zero.',
        },
        expect: { regime: 'saturated', lastStd: [0.9, 1], flagged: [0.7, 0.85], distinct: [100, 100] },
      },
      {
        text: { it: 'Prova He al posto di Xavier.', en: 'Try He instead of Xavier.' },
        apply: { init: 'he' },
        explanation: {
          it: 'He usa varianza 2/100 invece di 1/100: pesi circa 1.4 volte più grandi. Con tanh il segnale resta stabile, e la deviazione standard dell’ultimo strato è circa 0.55 invece di 0.25. Il raddoppio della varianza è pensato per ReLU, che azzera metà dei valori; tanh non ne ha bisogno, ma non ne soffre molto.',
          en: 'He uses variance 2/100 instead of 1/100: weights about 1.4 times larger. With tanh the signal stays stable, and the standard deviation of the last layer is about 0.55 instead of 0.25. The doubled variance is designed for ReLU, which zeroes half of the values; tanh does not need it, but does not suffer much from it.',
        },
        expect: { regime: 'stable', lastStd: [0.5, 0.6], flagged: [0, 0.01], distinct: [100, 100] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Pesi troppo piccoli o tutti uguali', en: 'Weights too small or all equal' },
    description: {
      it: 'Con tanh e pesi N(0, 0.01²) ogni strato moltiplica la deviazione standard del segnale per circa 0.1 (100 · 0.01² = 0.01 è il fattore sulla varianza): dopo otto strati restano valori dell’ordine di 10⁻⁸, tutti stretti attorno a zero. Poi vedrai cosa succede se i pesi sono tutti uguali.',
      en: 'With tanh and N(0, 0.01²) weights, every layer multiplies the standard deviation of the signal by about 0.1 (100 · 0.01² = 0.01 is the factor on the variance): after eight layers the values are of the order of 10⁻⁸, all squeezed around zero. Then you will see what happens when the weights are all equal.',
    },
    params: { init: 'small', activation: 'tanh', depth: 8, gain: 1 },
    prompts: [
      {
        text: { it: 'Riduci la profondità a 3.', en: 'Reduce the depth to 3.' },
        apply: { depth: 3 },
        explanation: {
          it: 'Bastano tre strati: la deviazione standard passa da 1 (ingresso) a 0.10, poi 0.010, poi circa 0.001. Ogni strato la divide per 10, e già dal secondo strato il segnale è sotto la soglia di 0.05 del distintivo.',
          en: 'Three layers are enough: the standard deviation goes from 1 (input) to 0.10, then 0.010, then about 0.001. Each layer divides it by 10, and from the second layer on the signal is below the 0.05 threshold of the badge.',
        },
        expect: { regime: 'vanishing', lastStd: [0.0008, 0.0012], flagged: [0, 0], distinct: [100, 100] },
      },
      {
        text: { it: 'Porta il guadagno g a 10.', en: 'Raise the gain g to 10.' },
        apply: { gain: 10 },
        explanation: {
          it: 'Moltiplicare per 10 i pesi N(0, 0.01²) dà pesi con deviazione standard 0.1, cioè esattamente la scala di Xavier per 100 unità. Gli istogrammi diventano identici a quelli dello scenario Facile: conta la scala dei pesi, non il nome dell’inizializzazione.',
          en: 'Multiplying the N(0, 0.01²) weights by 10 gives weights with standard deviation 0.1, which is exactly the Xavier scale for 100 units. The histograms become identical to those of the Easy scenario: what matters is the scale of the weights, not the name of the initialization.',
        },
        expect: { regime: 'stable', lastStd: [0.24, 0.26], flagged: [0, 0.001], distinct: [100, 100] },
      },
      {
        text: { it: 'Scegli «Costante 0.1».', en: 'Choose “Constant 0.1”.' },
        apply: { init: 'constant' },
        explanation: {
          it: 'Tutti i pesi valgono 0.1, la scala giusta, ma ogni unità di uno strato riceve esattamente la stessa somma e produce lo stesso valore: l’ultimo strato ha una sola unità diversa su 100. Il segnale non svanisce, anzi satura a ±1; ma 100 unità identiche valgono quanto una, e nell’addestramento riceverebbero lo stesso gradiente.',
          en: 'Every weight is 0.1, the right scale, but every unit of a layer receives exactly the same sum and produces the same value: the last layer has just one different unit out of 100. The signal does not vanish, it saturates at ±1; but 100 identical units are worth one, and in training they would receive the same gradient.',
        },
        expect: { regime: 'symmetric', lastStd: [0.99, 1], distinct: [1, 1] },
      },
      {
        text: { it: 'Scegli «Tutti zero».', en: 'Choose “All zeros”.' },
        apply: { init: 'zeros' },
        explanation: {
          it: 'Con pesi nulli ogni somma pesata vale 0 e tanh(0) = 0: gli istogrammi sono una sola barra al centro, ovunque. Senza bias, anche tutti i gradienti sono nulli: la rete non potrebbe imparare nulla.',
          en: 'With zero weights every weighted sum is 0 and tanh(0) = 0: the histograms are a single bar at the centre, everywhere. With no bias, all the gradients are zero too: the network could not learn anything.',
        },
        expect: { regime: 'symmetric', lastStd: [0, 0], flagged: [0, 0], distinct: [0, 0] },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'ReLU: servono i pesi di He', en: 'ReLU: you need He weights' },
    description: {
      it: 'Dieci strati con ReLU e pesi di Xavier. ReLU azzera circa metà dei valori, quindi la varianza del segnale si dimezza a ogni strato: il segnale si restringe verso zero. Con la varianza di He, doppia, il dimezzamento è compensato; con N(0, 1) invece il segnale esplode.',
      en: 'Ten layers with ReLU and Xavier weights. ReLU zeroes about half of the values, so the variance of the signal halves at every layer: the signal shrinks towards zero. With the He variance, twice as large, the halving is compensated; with N(0, 1), instead, the signal explodes.',
    },
    params: { init: 'xavier', activation: 'relu', depth: 10, gain: 1 },
    prompts: [
      {
        text: { it: 'Passa all’inizializzazione He.', en: 'Switch to the He initialization.' },
        apply: { init: 'he' },
        explanation: {
          it: 'Il raddoppio della varianza compensa l’azzeramento dei valori negativi: la deviazione standard resta tra 0.65 e 0.88 in tutti i dieci strati, senza collassare. Circa metà delle unità emette 0 in ogni strato, ed è normale per ReLU.',
          en: 'Doubling the variance compensates for the zeroing of the negative values: the standard deviation stays between 0.65 and 0.88 in all ten layers, without collapsing. About half of the units output 0 in every layer, and that is normal for ReLU.',
        },
        expect: { regime: 'stable', lastStd: [0.6, 0.7], flagged: [0.4, 0.6], distinct: [70, 90] },
      },
      {
        text: { it: 'Passa all’inizializzazione N(0, 1).', en: 'Switch to the N(0, 1) initialization.' },
        apply: { init: 'normal' },
        explanation: {
          it: 'Con pesi di deviazione standard 1 e 100 ingressi, la varianza della somma pesata cresce di circa 50 volte a ogni strato (100 / 2, il 2 è l’azzeramento di ReLU), cioè la deviazione standard di circa 7. Dopo dieci strati i valori sono dell’ordine di 10⁸: quasi tutte le attivazioni positive escono dal grafico, a destra.',
          en: 'With weights of standard deviation 1 and 100 inputs, the variance of the weighted sum grows by about 50 times at every layer (100 / 2, the 2 being the zeroing by ReLU), that is the standard deviation by about 7. After ten layers the values are of the order of 10⁸: almost every positive activation falls off the chart, on the right.',
        },
        expect: { regime: 'exploding', lastStd: [1e8, 3e8], flagged: [0.4, 0.6] },
      },
      {
        text: { it: 'Tieni Xavier ma porta il guadagno g a 1.41.', en: 'Keep Xavier but raise the gain g to 1.41.' },
        apply: { gain: 1.41 },
        explanation: {
          it: 'Moltiplicare i pesi per √2 ≈ 1.41 moltiplica la varianza per 2: da 1/100 a 2/100, cioè esattamente He. Gli istogrammi tornano stabili come con He: la differenza tra Xavier e He per ReLU è solo un fattore √2 sulla scala dei pesi.',
          en: 'Multiplying the weights by √2 ≈ 1.41 multiplies the variance by 2: from 1/100 to 2/100, which is exactly He. The histograms are stable again, as with He: the difference between Xavier and He for ReLU is just a factor √2 on the scale of the weights.',
        },
        expect: { regime: 'stable', lastStd: [0.58, 0.7], flagged: [0.4, 0.6] },
      },
      {
        text: { it: 'Tieni Xavier ma riduci la profondità a 4.', en: 'Keep Xavier but reduce the depth to 4.' },
        apply: { depth: 4 },
        explanation: {
          it: 'Il restringimento è lo stesso (circa 0.7 per strato), ma con quattro strati la deviazione standard scende solo da 0.60 a 0.22: il segnale è ancora leggibile. Il problema cresce come una potenza della profondità: una rete poco profonda non se ne accorge, una profonda sì.',
          en: 'The shrinking is the same (about 0.7 per layer), but with four layers the standard deviation only falls from 0.60 to 0.22: the signal is still readable. The problem grows as a power of the depth: a shallow network does not notice it, a deep one does.',
        },
        expect: { regime: 'stable', lastStd: [0.2, 0.24], flagged: [0.4, 0.6] },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): WeightInitScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
