import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ActivationId } from './model';

export interface ActParams {
  /** Functions drawn in the charts; the first one is the "primary" (tangent, slope product). */
  active: ActivationId[];
  /** Pre-activation at which the cursor sits. */
  x: number;
  /** Number of identical layers in the slope product f′(x)^L. */
  depth: number;
  /** Whether the softmax panel is shown. */
  showSoftmax: boolean;
  logits: [number, number, number];
  temperature: number;
}

/** One fact that a guided prompt announces; checked by scenarios.test.ts against the model. */
export interface Check {
  quantity: 'f' | 'df' | 'chain' | 'saturated' | 'prob';
  /** Function for f, df, chain, saturated. */
  fn?: ActivationId;
  /** Softmax output index for `prob`. */
  index?: number;
  value: number | boolean;
  /** Absolute tolerance for numbers (default 1e-3). */
  tolerance?: number;
}

export interface ActPrompt extends GuidedPromptData<ActParams> {
  expect: Check[];
}

export type ActScenario = ScenarioData<ActParams, ActPrompt>;

export const X_RANGE = { min: -6, max: 6, step: 0.1 } as const;
export const DEPTH_RANGE = { min: 1, max: 20, step: 1 } as const;
export const LOGIT_RANGE = { min: -6, max: 6, step: 0.1 } as const;
export const TEMPERATURE_RANGE = { min: 0.25, max: 4 } as const;

export const scenarios: ActScenario[] = [
  {
    id: 'easy',
    title: { it: 'La sigmoide e la sua derivata', en: 'The sigmoid and its derivative' },
    description: {
      it: 'La sigmoide σ(x) = 1/(1 + e⁻ˣ) schiaccia tutti i numeri in (0, 1). Nel grafico sotto trovi la sua derivata: dove la curva è quasi orizzontale la derivata è quasi zero. Sposta il cursore x e guarda la retta tangente cambiare pendenza.',
      en: 'The sigmoid σ(x) = 1/(1 + e⁻ˣ) squashes every number into (0, 1). The chart below shows its derivative: where the curve is almost flat the derivative is almost zero. Move the cursor x and watch the tangent line change its slope.',
    },
    params: { active: ['sigmoid'], x: 1, depth: 4, showSoftmax: false, logits: [2, 1, 0], temperature: 1 },
    prompts: [
      {
        text: {
          it: 'Porta il cursore a x = 0: quanto vale la pendenza?',
          en: 'Move the cursor to x = 0: what is the slope?',
        },
        apply: { x: 0 },
        explanation: {
          it: 'σ(0) = 0.5 e σ′(0) = σ(0)(1 − σ(0)) = 0.25: è il massimo della derivata. Anche nel punto più favorevole la sigmoide trasmette al massimo un quarto del segnale.',
          en: 'σ(0) = 0.5 and σ′(0) = σ(0)(1 − σ(0)) = 0.25: this is the maximum of the derivative. Even at its most favourable point the sigmoid passes on at most a quarter of the signal.',
        },
        expect: [
          { quantity: 'f', fn: 'sigmoid', value: 0.5 },
          { quantity: 'df', fn: 'sigmoid', value: 0.25 },
        ],
      },
      {
        text: {
          it: 'Ora sposta il cursore a x = 5, dentro la zona colorata.',
          en: 'Now move the cursor to x = 5, inside the shaded zone.',
        },
        apply: { x: 5 },
        explanation: {
          it: 'σ(5) ≈ 0.993, ma σ′(5) ≈ 0.0066: la curva è quasi piatta e la derivata è 38 volte più piccola del massimo. È la zona di saturazione: una variazione dell’ingresso quasi non cambia l’uscita, e quindi quasi non passa gradiente.',
          en: 'σ(5) ≈ 0.993, but σ′(5) ≈ 0.0066: the curve is almost flat and the derivative is 38 times smaller than its maximum. This is the saturation zone: a change in the input hardly changes the output, so hardly any gradient flows through.',
        },
        expect: [
          { quantity: 'df', fn: 'sigmoid', value: 0.0066, tolerance: 1e-4 },
          { quantity: 'saturated', fn: 'sigmoid', value: true },
        ],
      },
      {
        text: {
          it: 'Rimetti x = 0 e porta la profondità a L = 10 strati.',
          en: 'Put x back at 0 and set the depth to L = 10 layers.',
        },
        apply: { x: 0, depth: 10 },
        explanation: {
          it: 'Il prodotto delle derivate vale 0.25¹⁰ ≈ 9.5·10⁻⁷: dopo dieci strati sigmoidi il gradiente è stato diviso per oltre un milione, anche nel caso migliore. È il problema dei gradienti che svaniscono (lezione 2.8): per questo le reti profonde usano ReLU e simili.',
          en: 'The product of the derivatives is 0.25¹⁰ ≈ 9.5·10⁻⁷: after ten sigmoid layers the gradient has been divided by more than a million, even in the best case. This is the vanishing gradient problem (lesson 2.8): it is why deep networks use ReLU and the like.',
        },
        expect: [{ quantity: 'chain', fn: 'sigmoid', value: 0.25 ** 10, tolerance: 1e-9 }],
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Sigmoide, tanh e ReLU a confronto', en: 'Sigmoid, tanh and ReLU compared' },
    description: {
      it: 'Tre attivazioni sullo stesso grafico. La tanh è una sigmoide riscalata e centrata sullo zero; la ReLU, max(0, x), non satura mai a destra ma ha una semiretta a sinistra dove la derivata è zero. Le fasce sotto il grafico delle derivate mostrano dove ciascuna funzione è satura.',
      en: 'Three activations on the same chart. The tanh is a rescaled sigmoid centred on zero; the ReLU, max(0, x), never saturates on the right but has a half-line on the left where the derivative is zero. The strips under the derivative chart show where each function is saturated.',
    },
    params: { active: ['sigmoid', 'tanh', 'relu'], x: -1, depth: 4, showSoftmax: false, logits: [2, 1, 0], temperature: 1 },
    prompts: [
      {
        text: {
          it: 'Porta il cursore a x = 0 e confronta i valori delle funzioni.',
          en: 'Move the cursor to x = 0 and compare the values of the functions.',
        },
        apply: { x: 0 },
        explanation: {
          it: 'La tanh vale 0 e ha pendenza 1; la sigmoide vale 0.5 e ha pendenza 0.25. La tanh è centrata sullo zero (le uscite hanno segno positivo e negativo) e ha una derivata quattro volte più grande: per questo si preferisce alla sigmoide negli strati nascosti.',
          en: 'The tanh equals 0 and has slope 1; the sigmoid equals 0.5 and has slope 0.25. The tanh is zero-centred (outputs are both positive and negative) and its derivative is four times larger: that is why it is preferred to the sigmoid in hidden layers.',
        },
        expect: [
          { quantity: 'f', fn: 'tanh', value: 0 },
          { quantity: 'df', fn: 'tanh', value: 1 },
          { quantity: 'f', fn: 'sigmoid', value: 0.5 },
          { quantity: 'df', fn: 'sigmoid', value: 0.25 },
        ],
      },
      {
        text: {
          it: 'Sposta il cursore a x = −2. Chi è saturo?',
          en: 'Move the cursor to x = −2. Which one is saturated?',
        },
        apply: { x: -2 },
        explanation: {
          it: 'La tanh è già satura (derivata 0.07, meno del 10% del suo massimo), la ReLU ha derivata esattamente 0: il neurone è "spento" e non riceve gradiente. La sigmoide, con derivata 0.105, non è ancora satura: la tanh saturava prima perché è più ripida.',
          en: 'The tanh is already saturated (derivative 0.07, less than 10% of its maximum), the ReLU has derivative exactly 0: the neuron is "off" and receives no gradient. The sigmoid, with derivative 0.105, is not saturated yet: the tanh saturates sooner because it is steeper.',
        },
        expect: [
          { quantity: 'saturated', fn: 'tanh', value: true },
          { quantity: 'df', fn: 'tanh', value: 0.0707, tolerance: 1e-4 },
          { quantity: 'df', fn: 'relu', value: 0 },
          { quantity: 'saturated', fn: 'sigmoid', value: false },
          { quantity: 'df', fn: 'sigmoid', value: 0.105, tolerance: 1e-3 },
        ],
      },
      {
        text: {
          it: 'Ora sposta il cursore a x = 3.',
          en: 'Now move the cursor to x = 3.',
        },
        apply: { x: 3 },
        explanation: {
          it: 'Per x positivo grande la ReLU ha sempre derivata 1: non satura mai, e un prodotto di derivate uguali a 1 non svanisce. La tanh invece ha pendenza 0.0099 ed è satura. Questa è la ragione principale del successo della ReLU nelle reti profonde.',
          en: 'For large positive x the ReLU always has derivative 1: it never saturates, and a product of derivatives equal to 1 does not vanish. The tanh instead has slope 0.0099 and is saturated. This is the main reason behind the success of the ReLU in deep networks.',
        },
        expect: [
          { quantity: 'df', fn: 'relu', value: 1 },
          { quantity: 'saturated', fn: 'relu', value: false },
          { quantity: 'df', fn: 'tanh', value: 0.00987, tolerance: 1e-4 },
          { quantity: 'saturated', fn: 'tanh', value: true },
        ],
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'ReLU, Leaky ReLU, GELU e softmax', en: 'ReLU, Leaky ReLU, GELU and softmax' },
    description: {
      it: 'Le varianti della ReLU risolvono il problema dei neuroni spenti, ognuna a modo suo. In basso c’è la softmax, che non agisce su un numero ma su un vettore di punteggi (logit) e li trasforma in una distribuzione di probabilità.',
      en: 'The ReLU variants fix the problem of switched-off neurons, each in its own way. At the bottom is the softmax, which does not act on a single number but on a vector of scores (logits) and turns them into a probability distribution.',
    },
    params: { active: ['relu', 'leakyRelu', 'gelu'], x: -1, depth: 4, showSoftmax: true, logits: [2, 1, 0], temperature: 1 },
    prompts: [
      {
        text: {
          it: 'Porta il cursore a x = −3 e guarda ReLU, Leaky ReLU e GELU.',
          en: 'Move the cursor to x = −3 and look at ReLU, Leaky ReLU and GELU.',
        },
        apply: { x: -3 },
        explanation: {
          it: 'La ReLU vale 0 con pendenza 0 (neurone morto). La Leaky ReLU vale −0.03 e ha pendenza 0.01: un piccolo gradiente passa ancora e il neurone può riprendersi. La GELU vale circa −0.004 e ha pendenza leggermente negativa (−0.012): è liscia, e non è nemmeno monotona.',
          en: 'The ReLU equals 0 with slope 0 (a dead neuron). The Leaky ReLU equals −0.03 and has slope 0.01: a small gradient still gets through and the neuron can recover. The GELU equals about −0.004 and has a slightly negative slope (−0.012): it is smooth, and not even monotonic.',
        },
        expect: [
          { quantity: 'f', fn: 'relu', value: 0 },
          { quantity: 'df', fn: 'relu', value: 0 },
          { quantity: 'f', fn: 'leakyRelu', value: -0.03, tolerance: 1e-6 },
          { quantity: 'df', fn: 'leakyRelu', value: 0.01, tolerance: 1e-6 },
          { quantity: 'f', fn: 'gelu', value: -0.00405, tolerance: 1e-4 },
          { quantity: 'df', fn: 'gelu', value: -0.0119, tolerance: 1e-3 },
        ],
      },
      {
        text: {
          it: 'Lascia i logit z = (2, 1, 0) e temperatura 1: quali probabilità escono?',
          en: 'Keep the logits z = (2, 1, 0) and temperature 1: which probabilities come out?',
        },
        apply: { logits: [2, 1, 0], temperature: 1 },
        explanation: {
          it: 'softmax(2, 1, 0) = (0.665, 0.245, 0.090): le probabilità sommano a 1 e il logit più grande vince, ma senza prendere tutto. Ogni unità in più di logit moltiplica la probabilità relativa per e ≈ 2.72.',
          en: 'softmax(2, 1, 0) = (0.665, 0.245, 0.090): the probabilities add up to 1 and the largest logit wins, but without taking everything. Each extra unit of logit multiplies the relative probability by e ≈ 2.72.',
        },
        expect: [
          { quantity: 'prob', index: 0, value: 0.66524 },
          { quantity: 'prob', index: 1, value: 0.24473 },
          { quantity: 'prob', index: 2, value: 0.09003 },
        ],
      },
      {
        text: {
          it: 'Aggiungi 2 a tutti i logit: z = (4, 3, 2).',
          en: 'Add 2 to every logit: z = (4, 3, 2).',
        },
        apply: { logits: [4, 3, 2], temperature: 1 },
        explanation: {
          it: 'Le probabilità non cambiano: (0.665, 0.245, 0.090). La softmax dipende solo dalle differenze tra i logit, perché il fattore e² si semplifica tra numeratore e denominatore. Nel codice si sottrae il massimo proprio per evitare overflow senza cambiare il risultato.',
          en: 'The probabilities do not change: (0.665, 0.245, 0.090). The softmax depends only on the differences between the logits, because the factor e² cancels between numerator and denominator. In code the maximum is subtracted precisely to avoid overflow without changing the result.',
        },
        expect: [
          { quantity: 'prob', index: 0, value: 0.66524 },
          { quantity: 'prob', index: 1, value: 0.24473 },
          { quantity: 'prob', index: 2, value: 0.09003 },
        ],
      },
      {
        text: {
          it: 'Torna a z = (2, 1, 0) e abbassa la temperatura a T = 0.25.',
          en: 'Go back to z = (2, 1, 0) and lower the temperature to T = 0.25.',
        },
        apply: { logits: [2, 1, 0], temperature: 0.25 },
        explanation: {
          it: 'Dividere i logit per T = 0.25 equivale a quadruplicare le differenze: z/T = (8, 4, 0) e la prima probabilità sale a 0.982. Con T → 0 la softmax tende al massimo secco (argmax), con T grande tende alla distribuzione uniforme.',
          en: 'Dividing the logits by T = 0.25 is the same as quadrupling the differences: z/T = (8, 4, 0) and the first probability rises to 0.982. As T → 0 the softmax tends to a hard maximum (argmax), as T grows it tends to the uniform distribution.',
        },
        expect: [
          { quantity: 'prob', index: 0, value: 0.98168, tolerance: 1e-4 },
          { quantity: 'prob', index: 1, value: 0.01799, tolerance: 1e-4 },
        ],
      },
    ],
  },
];

export function getScenario(id: ScenarioId): ActScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
