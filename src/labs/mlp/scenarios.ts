import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { NetworkId, Shape } from './model';

export interface MlpParams {
  network: NetworkId;
  /** Input vector; its length is the size of the input layer. */
  x: number[];
  /** Number of examples processed at once: only changes the shapes of the matrices. */
  batch: number;
  /** Forward-pass step: layers 0 … step are computed and shown (0 = only the inputs). */
  step: number;
}

/** One fact that a guided prompt announces; checked by scenarios.test.ts against the model. */
export type MlpCheck =
  | { kind: 'output'; values: number[]; tolerance?: number }
  | { kind: 'activation'; layer: number; values: number[]; tolerance?: number }
  | { kind: 'inactive'; layer: number; count: number }
  | { kind: 'params'; total: number }
  | { kind: 'shape'; layer: number; name: 'W' | 'A' | 'Z'; shape: Shape };

export interface MlpPrompt extends GuidedPromptData<MlpParams> {
  expect: MlpCheck[];
}

export type MlpScenario = ScenarioData<MlpParams, MlpPrompt>;

export const INPUT_RANGE = { min: -1, max: 1, step: 0.05 } as const;
export const BATCH_RANGE = { min: 1, max: 8, step: 1 } as const;

export const scenarios: MlpScenario[] = [
  {
    id: 'easy',
    title: { it: 'Una rete che risolve XOR', en: 'A network that solves XOR' },
    description: {
      it: 'Due ingressi, due neuroni nascosti ReLU, un’uscita: 9 parametri. I pesi sono scelti a mano in modo che la rete calcoli XOR, il problema che un singolo percettrone non sa risolvere. Passa il mouse (o la tastiera) su un neurone per vedere il suo calcolo.',
      en: 'Two inputs, two ReLU hidden neurons, one output: 9 parameters. The weights are hand-picked so that the network computes XOR, the problem a single perceptron cannot solve. Hover (or focus) a neuron to see its computation.',
    },
    params: { network: 'xor', x: [1, 0], batch: 1, step: 2 },
    prompts: [
      {
        text: {
          it: 'Imposta x₁ = 1 e x₂ = 0: che cosa calcolano i due neuroni nascosti e l’uscita?',
          en: 'Set x₁ = 1 and x₂ = 0: what do the two hidden neurons and the output compute?',
        },
        apply: { x: [1, 0], step: 2 },
        explanation: {
          it: 'Il primo neurone nascosto vede la somma x₁ + x₂ = 1 e vale 1; il secondo vede x₁ + x₂ − 1 = 0 e la ReLU lo spegne. L’uscita è 1·1 − 2·0 = 1: XOR(1, 0) = 1.',
          en: 'The first hidden neuron sees the sum x₁ + x₂ = 1 and equals 1; the second sees x₁ + x₂ − 1 = 0 and the ReLU switches it off. The output is 1·1 − 2·0 = 1: XOR(1, 0) = 1.',
        },
        expect: [
          { kind: 'activation', layer: 1, values: [1, 0] },
          { kind: 'output', values: [1] },
        ],
      },
      {
        text: {
          it: 'Ora x₁ = 1 e x₂ = 1, e guarda lo strato nascosto.',
          en: 'Now x₁ = 1 and x₂ = 1, and look at the hidden layer.',
        },
        apply: { x: [1, 1], step: 2 },
        explanation: {
          it: 'Con entrambi gli ingressi accesi i due neuroni nascosti valgono 2 e 1. L’uscita è 1·2 − 2·1 = 0: il secondo neurone, che si accende solo quando x₁ + x₂ > 1, "sottrae" quanto basta per portare il risultato a zero. È così che due soli neuroni nascosti ottengono ciò che nessuna retta può.',
          en: 'With both inputs on, the two hidden neurons equal 2 and 1. The output is 1·2 − 2·1 = 0: the second neuron, which switches on only when x₁ + x₂ > 1, "subtracts" exactly enough to bring the result to zero. That is how two hidden neurons achieve what no single line can.',
        },
        expect: [
          { kind: 'activation', layer: 1, values: [2, 1] },
          { kind: 'output', values: [0] },
        ],
      },
      {
        text: {
          it: 'Imposta x₁ = 0, x₂ = 0 e premi "Un passo" per rivelare gli strati uno alla volta.',
          en: 'Set x₁ = 0, x₂ = 0 and press "One step" to reveal the layers one at a time.',
        },
        apply: { x: [0, 0], step: 0 },
        explanation: {
          it: 'Con ingressi nulli i due neuroni nascosti hanno preattivazione 0 e −1: la ReLU li porta entrambi a 0. L’uscita è 0 − 0 = 0. Il passo-passo mostra che ogni strato dipende solo dal precedente: prima si calcola tutto lo strato 1, poi lo strato 2.',
          en: 'With null inputs the two hidden neurons have pre-activations 0 and −1: the ReLU brings both to 0. The output is 0 − 0 = 0. Stepping shows that each layer depends only on the previous one: first the whole of layer 1 is computed, then layer 2.',
        },
        expect: [
          { kind: 'activation', layer: 1, values: [0, 0] },
          { kind: 'output', values: [0] },
        ],
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Un piccolo classificatore 3-4-2', en: 'A small 3-4-2 classifier' },
    description: {
      it: 'Tre ingressi, quattro neuroni nascosti ReLU e due uscite con softmax: le probabilità di due classi A e B. L’uscita A cresce con x₁, la B con x₃. Guarda quali neuroni nascosti si spengono e come i pesi positivi (linee piene) e negativi (tratteggiate) spostano le probabilità.',
      en: 'Three inputs, four ReLU hidden neurons and two softmax outputs: the probabilities of two classes A and B. Output A grows with x₁, B with x₃. See which hidden neurons switch off and how positive (solid) and negative (dashed) weights shift the probabilities.',
    },
    params: { network: 'classifier', x: [0.8, 0.2, 0.4], batch: 1, step: 2 },
    prompts: [
      {
        text: {
          it: 'Accendi solo il primo ingresso: x = (1, 0, 0).',
          en: 'Switch on only the first input: x = (1, 0, 0).',
        },
        apply: { x: [1, 0, 0] },
        explanation: {
          it: 'Tre neuroni nascosti su quattro si spengono (valgono 0) e resta acceso solo quello che guarda x₁. Le uscite sono z = (2, −1), quindi la softmax dà (0.953, 0.047): la rete è quasi certa della classe A.',
          en: 'Three of the four hidden neurons switch off (they equal 0) and only the one that looks at x₁ stays on. The outputs are z = (2, −1), so the softmax gives (0.953, 0.047): the network is almost sure of class A.',
        },
        expect: [
          { kind: 'inactive', layer: 1, count: 3 },
          { kind: 'activation', layer: 1, values: [1, 0, 0, 0] },
          { kind: 'output', values: [0.9526, 0.0474], tolerance: 1e-3 },
        ],
      },
      {
        text: {
          it: 'Ora accendi solo il terzo: x = (0, 0, 1).',
          en: 'Now switch on only the third: x = (0, 0, 1).',
        },
        apply: { x: [0, 0, 1] },
        explanation: {
          it: 'La situazione si rovescia: si accende il secondo neurone nascosto e le probabilità diventano (0.047, 0.953). La rete è simmetrica rispetto a x₁ e x₃ perché i suoi pesi lo sono.',
          en: 'The situation is reversed: the second hidden neuron switches on and the probabilities become (0.047, 0.953). The network is symmetric in x₁ and x₃ because its weights are.',
        },
        expect: [
          { kind: 'activation', layer: 1, values: [0, 1, 0, 0] },
          { kind: 'output', values: [0.0474, 0.9526], tolerance: 1e-3 },
        ],
      },
      {
        text: {
          it: 'Accendi tutti gli ingressi: x = (1, 1, 1).',
          en: 'Switch on all the inputs: x = (1, 1, 1).',
        },
        apply: { x: [1, 1, 1] },
        explanation: {
          it: 'Le evidenze per A e per B si equilibrano esattamente: z = (1, 1), quindi la softmax dà (0.5, 0.5). I neuroni nascosti 1 e 2 (0.5 ciascuno) e il quarto (1) spingono in modo uguale le due uscite. Con logit uguali la softmax è l’uniforme.',
          en: 'The evidence for A and for B balances exactly: z = (1, 1), so the softmax gives (0.5, 0.5). Hidden neurons 1 and 2 (0.5 each) and the fourth (1) push the two outputs equally. With equal logits the softmax is uniform.',
        },
        expect: [
          { kind: 'activation', layer: 1, values: [0.5, 0.5, 0, 1] },
          { kind: 'output', values: [0.5, 0.5] },
        ],
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Due strati nascosti: dimensioni e parametri', en: 'Two hidden layers: shapes and parameters' },
    description: {
      it: 'Una rete 4-5-4-3 con pesi generati in modo casuale ma fisso. Qui conta la contabilità: ogni strato è un prodotto di matrici con forme precise, e puoi processare più esempi insieme (il batch) cambiando solo il numero di colonne.',
      en: 'A 4-5-4-3 network with weights that are random but fixed. What matters here is the bookkeeping: each layer is a matrix product with precise shapes, and you can process several examples at once (the batch) by changing only the number of columns.',
    },
    params: { network: 'deep', x: [0.8, 0.2, 0.6, 0.4], batch: 1, step: 3 },
    prompts: [
      {
        text: {
          it: 'Quanti parametri ha questa rete? Guarda la riga "parametri" nei valori.',
          en: 'How many parameters does this network have? Look at the "parameters" row of the values.',
        },
        apply: {},
        explanation: {
          it: 'Ogni strato ha n_l·n_{l−1} pesi più n_l bias: 5·4 + 5 = 25, poi 4·5 + 4 = 24, poi 3·4 + 3 = 15. In totale 64 parametri. Per una rete 784-128-10 lo stesso conto dà 101 770.',
          en: 'Each layer has n_l·n_{l−1} weights plus n_l biases: 5·4 + 5 = 25, then 4·5 + 4 = 24, then 3·4 + 3 = 15. In total, 64 parameters. For a 784-128-10 network the same count gives 101,770.',
        },
        expect: [{ kind: 'params', total: 64 }],
      },
      {
        text: {
          it: 'Porta il batch a 8 esempi e leggi le forme del secondo strato.',
          en: 'Set the batch to 8 examples and read the shapes of the second layer.',
        },
        apply: { batch: 8 },
        explanation: {
          it: 'Per il secondo strato W⁽²⁾ è 4×5 e non cambia; l’ingresso A⁽¹⁾ diventa 5×8 (una colonna per esempio) e il risultato Z⁽²⁾ è 4×8. Il batch aggiunge colonne, mai righe: la stessa matrice W viene applicata a tutti gli esempi in un solo prodotto, ed è per questo che le GPU sono così efficaci.',
          en: 'For the second layer W⁽²⁾ is 4×5 and does not change; the input A⁽¹⁾ becomes 5×8 (one column per example) and the result Z⁽²⁾ is 4×8. The batch adds columns, never rows: the same matrix W is applied to all examples in a single product, which is why GPUs are so effective.',
        },
        expect: [
          { kind: 'shape', layer: 2, name: 'W', shape: [4, 5] },
          { kind: 'shape', layer: 2, name: 'A', shape: [5, 8] },
          { kind: 'shape', layer: 2, name: 'Z', shape: [4, 8] },
        ],
      },
      {
        text: {
          it: 'Imposta x = (1, 0, 0, 0): quanti neuroni del primo strato si spengono?',
          en: 'Set x = (1, 0, 0, 0): how many neurons of the first layer switch off?',
        },
        apply: { x: [1, 0, 0, 0], step: 3 },
        explanation: {
          it: 'Due neuroni su cinque hanno preattivazione negativa (−0.5 e −0.7) e la ReLU li azzera: lo strato passa avanti solo tre valori non nulli, (0.2, 1, 0.7). Un neurone spento non contribuisce all’uscita e non riceve gradiente in quell’esempio.',
          en: 'Two neurons out of five have a negative pre-activation (−0.5 and −0.7) and the ReLU zeroes them: the layer passes on only three non-zero values, (0.2, 1, 0.7). A switched-off neuron does not contribute to the output and receives no gradient on that example.',
        },
        expect: [
          { kind: 'inactive', layer: 1, count: 2 },
          { kind: 'activation', layer: 1, values: [0.2, 0, 1, 0, 0.7] },
          { kind: 'output', values: [0.6133, 0.339, 0.0477], tolerance: 1e-3 },
        ],
      },
    ],
  },
];

export function getScenario(id: ScenarioId): MlpScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
