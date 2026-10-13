import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { GraphId, Values } from './model';

export interface BpParams {
  /** Value of every leaf of the scenario's graph. */
  leaves: Values;
  /** Learning rate of the "update parameters" button. */
  eta: number;
}

export interface BpPrompt extends GuidedPromptData<BpParams> {
  /** Numbers the explanation quotes; checked by scenarios.test.ts (`updatedLoss` = loss after one gradient step). */
  expect: { values?: Values; grads?: Values; updatedLoss?: number };
}

export interface BpScenario extends ScenarioData<BpParams, BpPrompt> {
  graph: GraphId;
}

export interface SliderSpec {
  min: number;
  max: number;
  step: number;
}

/** Range of the slider of each leaf. */
export const LEAF_SLIDERS: Record<string, SliderSpec> = {
  w: { min: -4, max: 4, step: 0.1 },
  b: { min: -4, max: 4, step: 0.1 },
  x: { min: -4, max: 4, step: 0.1 },
  x1: { min: -4, max: 4, step: 0.1 },
  x2: { min: -4, max: 4, step: 0.1 },
  y: { min: -12, max: 12, step: 0.5 },
};

export const ETA_RANGE = { min: 0.01, max: 0.5, step: 0.01 } as const;

const linearLeaves: Values = { w: 2, x: 3, b: 1, y: 10 };
const neuronLeaves: Values = { w: 0.5, x: 2, b: -0.5, y: -1 };
const sharedLeaves: Values = { w: 0.5, x1: 1, x2: 2, b: -0.5, y: 0 };

export const scenarios: BpScenario[] = [
  {
    id: 'easy',
    graph: 'linear',
    title: { it: 'Una retta e un errore al quadrato', en: 'A line and a squared error' },
    description: {
      it: 'L = (w·x + b − y)²: il caso più piccolo di regressione lineare. Ogni nodo fa una sola operazione semplice; il backward moltiplica le derivate locali lungo il grafo, dalla loss fino ai parametri.',
      en: 'L = (w·x + b − y)²: the smallest linear regression. Every node performs one simple operation; the backward pass multiplies the local derivatives along the graph, from the loss back to the parameters.',
    },
    params: { leaves: linearLeaves, eta: 0.01 },
    prompts: [
      {
        text: {
          it: 'Porta y a 7: la predizione p = 7 è già giusta. Cosa diventano i gradienti?',
          en: 'Set y to 7: the prediction p = 7 is already right. What happens to the gradients?',
        },
        apply: { leaves: { ...linearLeaves, y: 7 } },
        explanation: {
          it: 'L’errore e = p − y vale 0, quindi ∂L/∂e = 2e = 0. Ogni passo del backward moltiplica per questo zero: tutti i gradienti sono 0. Un modello già perfetto non riceve alcuna correzione.',
          en: 'The error e = p − y is 0, so ∂L/∂e = 2e = 0. Every backward step multiplies by that zero: all gradients are 0. A model that is already perfect gets no correction.',
        },
        expect: { values: { L: 0, e: 0 }, grads: { e: 0, p: 0, m: 0, w: 0, b: 0, x: 0, y: 0 } },
      },
      {
        text: {
          it: 'Porta x a 0. Quale gradiente sparisce, e quale no?',
          en: 'Set x to 0. Which gradient disappears, and which one does not?',
        },
        apply: { leaves: { ...linearLeaves, x: 0 } },
        explanation: {
          it: 'Per il nodo m = w·x vale ∂m/∂w = x = 0: il gradiente −18 che arriva a m viene moltiplicato per zero e non raggiunge w. Il bias b è sommato, quindi riceve −18 intatto. Con un ingresso nullo non si può imparare il peso.',
          en: 'For the node m = w·x we have ∂m/∂w = x = 0: the gradient −18 arriving at m is multiplied by zero and never reaches w. The bias b is added, so it receives −18 untouched. With a zero input the weight cannot be learned.',
        },
        expect: { values: { e: -9, L: 81 }, grads: { w: 0, b: -18, x: -36 } },
      },
      {
        text: {
          it: 'Lascia finire il backward e premi «Aggiorna i parametri» con η = 0.01.',
          en: 'Let the backward pass finish and press “Update parameters” with η = 0.01.',
        },
        apply: { eta: 0.01 },
        explanation: {
          it: 'w ← 2 − 0.01·(−18) = 2.18 e b ← 1 − 0.01·(−6) = 1.06. La nuova predizione è 2.18·3 + 1.06 = 7.6 e la loss scende da 9 a (7.6 − 10)² = 5.76: il gradiente calcolato dal backward è davvero una direzione di discesa.',
          en: 'w ← 2 − 0.01·(−18) = 2.18 and b ← 1 − 0.01·(−6) = 1.06. The new prediction is 2.18·3 + 1.06 = 7.6 and the loss falls from 9 to (7.6 − 10)² = 5.76: the gradient computed by backpropagation really is a descent direction.',
        },
        expect: { updatedLoss: 5.76 },
      },
    ],
  },
  {
    id: 'medium',
    graph: 'neuron',
    title: { it: 'Un neurone con tanh', en: 'A neuron with tanh' },
    description: {
      it: 'L = (tanh(w·x + b) − y)²: un neurone con attivazione. Il nodo tanh ha una derivata locale 1 − tanh² che dipende dal valore: dove la tanh è piatta il gradiente si spegne.',
      en: 'L = (tanh(w·x + b) − y)²: a neuron with an activation. The tanh node has a local derivative 1 − tanh² that depends on its value: where tanh is flat, the gradient fades away.',
    },
    params: { leaves: neuronLeaves, eta: 0.1 },
    prompts: [
      {
        text: {
          it: 'Metti w = 0 e b = 0: la tanh è nel suo punto più sensibile (z = 0).',
          en: 'Set w = 0 and b = 0: tanh sits at its most sensitive point (z = 0).',
        },
        apply: { leaves: { ...neuronLeaves, w: 0, b: 0 } },
        explanation: {
          it: 'Con z = 0 la derivata locale 1 − tanh²(0) vale 1, il massimo: il gradiente attraversa il nodo senza attenuarsi. Con e = 0 − (−1) = 1 si ha ∂L/∂z = 2 e ∂L/∂w = 2·x = 4.',
          en: 'With z = 0 the local derivative 1 − tanh²(0) is 1, its maximum: the gradient crosses the node without attenuation. With e = 0 − (−1) = 1 we get ∂L/∂z = 2 and ∂L/∂w = 2·x = 4.',
        },
        expect: { values: { z: 0, L: 1 }, grads: { z: 2, w: 4, b: 2, x: 0 } },
      },
      {
        text: {
          it: 'Porta w a 3: il neurone si satura (z = 5.5). Guarda i gradienti.',
          en: 'Set w to 3: the neuron saturates (z = 5.5). Look at the gradients.',
        },
        apply: { leaves: { ...neuronLeaves, w: 3 } },
        explanation: {
          it: 'Il bersaglio è −1 e il neurone risponde ≈ +1: la loss è quasi al massimo (≈ 4). Ma 1 − tanh²(5.5) ≈ 6.7·10⁻⁵, e il gradiente su w crolla a ≈ 5·10⁻⁴. Il segnale d’errore muore attraversando la tanh: è il problema dei gradienti che svaniscono.',
          en: 'The target is −1 and the neuron answers ≈ +1: the loss is almost at its maximum (≈ 4). But 1 − tanh²(5.5) ≈ 6.7·10⁻⁵, and the gradient on w collapses to ≈ 5·10⁻⁴. The error signal dies while crossing tanh: this is the vanishing-gradient problem.',
        },
        expect: { values: { L: 3.9999 }, grads: { w: 0.0005344, z: 0.0002672 } },
      },
      {
        text: {
          it: 'Dal punto iniziale, completa il backward e premi «Aggiorna i parametri» con η = 0.1.',
          en: 'From the starting point, finish the backward pass and press “Update parameters” with η = 0.1.',
        },
        apply: { eta: 0.1 },
        explanation: {
          it: 'w passa da 0.5 a 0.5 − 0.1·4.60 ≈ 0.04 e b da −0.5 a ≈ −0.73. Ora z ≈ −0.65, tanh(z) ≈ −0.57, più vicino al bersaglio −1: la loss scende da 2.14 a 0.18.',
          en: 'w goes from 0.5 to 0.5 − 0.1·4.60 ≈ 0.04 and b from −0.5 to ≈ −0.73. Now z ≈ −0.65 and tanh(z) ≈ −0.57, closer to the target −1: the loss drops from 2.14 to 0.18.',
        },
        expect: { updatedLoss: 0.1835 },
      },
    ],
  },
  {
    id: 'hard',
    graph: 'shared',
    title: { it: 'Un peso usato due volte', en: 'A weight used twice' },
    description: {
      it: 'L = (tanh(w·x₁ + w·x₂ + b) − y)²: lo stesso peso w entra in due prodotti, come in una convoluzione o in una rete ricorrente. Il nodo w ha due archi in uscita: il suo gradiente è la somma dei contributi dei due cammini.',
      en: 'L = (tanh(w·x₁ + w·x₂ + b) − y)²: the same weight w enters two products, as in a convolution or a recurrent network. The node w has two outgoing edges: its gradient is the sum of the contributions of the two paths.',
    },
    params: { leaves: sharedLeaves, eta: 0.1 },
    prompts: [
      {
        text: {
          it: 'Imposta x₂ = −1 e guarda come si accumula il gradiente di w.',
          en: 'Set x₂ = −1 and watch how the gradient of w accumulates.',
        },
        apply: { leaves: { ...sharedLeaves, x2: -1 } },
        explanation: {
          it: 'Con g = ∂L/∂s ≈ −0.727, il cammino attraverso m₁ aggiunge g·x₁ = −0.727 e quello attraverso m₂ aggiunge g·x₂ = +0.727. La somma è esattamente 0: w influenza l’uscita solo tramite x₁ + x₂ = 0. Con «=» al posto di «+=» si sarebbe tenuto un solo contributo, sbagliando.',
          en: 'With g = ∂L/∂s ≈ −0.727, the path through m₁ adds g·x₁ = −0.727 and the one through m₂ adds g·x₂ = +0.727. The sum is exactly 0: w affects the output only through x₁ + x₂ = 0. Writing “=” instead of “+=” would keep a single contribution and get it wrong.',
        },
        expect: { values: { s: 0, z: -0.5 }, grads: { s: -0.72686, w: 0, b: -0.72686 } },
      },
      {
        text: {
          it: 'Dal punto iniziale, completa il backward e premi «Aggiorna i parametri» con η = 0.1.',
          en: 'From the starting point, finish the backward pass and press “Update parameters” with η = 0.1.',
        },
        apply: { eta: 0.1 },
        explanation: {
          it: 'Qui ∂L/∂w = g·x₁ + g·x₂ = 0.640·1 + 0.640·2 ≈ 1.919 (due addizioni). Il passo porta w da 0.5 a ≈ 0.308 e b a ≈ −0.564; la loss scende da 0.580 a 0.119.',
          en: 'Here ∂L/∂w = g·x₁ + g·x₂ = 0.640·1 + 0.640·2 ≈ 1.919 (two additions). The step moves w from 0.5 to ≈ 0.308 and b to ≈ −0.564; the loss drops from 0.580 to 0.119.',
        },
        expect: { grads: { w: 1.9191 }, updatedLoss: 0.11936 },
      },
      {
        text: {
          it: 'Porta w a 2: la tanh si satura anche con il peso condiviso.',
          en: 'Set w to 2: tanh saturates even with the shared weight.',
        },
        apply: { leaves: { ...sharedLeaves, w: 2 } },
        explanation: {
          it: 'Ora z = 2·1 + 2·2 − 0.5 = 5.5 e l’uscita è ≈ 1 contro un bersaglio 0: la loss è ≈ 1. Ma 1 − tanh²(5.5) ≈ 6.7·10⁻⁵ strozza il segnale: ∂L/∂w ≈ 4·10⁻⁴ nonostante l’errore sia grande.',
          en: 'Now z = 2·1 + 2·2 − 0.5 = 5.5 and the output is ≈ 1 against a target of 0: the loss is ≈ 1. But 1 − tanh²(5.5) ≈ 6.7·10⁻⁵ chokes the signal: ∂L/∂w ≈ 4·10⁻⁴ even though the error is large.',
        },
        expect: { values: { z: 5.5, L: 0.99993 }, grads: { w: 0.0004008 } },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): BpScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}

/** Leaves of the scenario after a prompt: the prompt's `leaves` replace the whole set. */
export function promptParams(scenario: BpScenario, index: number): BpParams {
  return { ...scenario.params, ...scenario.prompts[index].apply };
}
