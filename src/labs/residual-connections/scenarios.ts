import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { Activation, Regime, View } from './model';

export type LabView = 'gradient' | 'landscape';

export interface RcParams {
  depth: number;
  activation: Activation;
  /** Scale β of the residual branch. */
  beta: number;
  /** Which network(s) the gradient chart draws. */
  show: View;
  /** What the chart column shows: the gradient norms per layer (live) or the loss landscape (precomputed). */
  view: LabView;
}

/** What running a prompt must produce; checked by scenarios.test.ts (landscape numbers come from the data files). */
export interface RcExpect {
  plainRegime?: Regime;
  residualRegime?: Regime;
  /** Allowed range of r = ‖g⁽¹⁾‖ / ‖g⁽ᴸ⁾‖. */
  plainRatio?: readonly [number, number];
  residualRatio?: readonly [number, number];
  /** Upper bound on the norm of the whole gradient of the residual network. */
  residualTotalBelow?: number;
  /** The two networks coincide (no residual block). */
  identical?: boolean;
  landscape?: {
    /** β of the residual slice that the lab must pick. */
    betaUsed?: number;
    plainMedianAtLeast?: number;
    residualMedianAtMost?: number;
    plainGoodShareAtMost?: number;
    residualGoodShareAtLeast?: number;
    /** The plain network never left the plateau ℒ = ln 2. */
    plainStuckAtChance?: boolean;
  };
}

export interface RcPrompt extends GuidedPromptData<RcParams> {
  expect: RcExpect;
}

export type RcScenario = ScenarioData<RcParams, RcPrompt>;

/** The preview: the deep sigmoid network of the medium scenario, gradients only, with the depth slider. */
export const previewParams: RcParams = { depth: 20, activation: 'sigmoid', beta: 1, show: 'both', view: 'gradient' };

export const scenarios: RcScenario[] = [
  {
    id: 'easy',
    title: { it: 'Rete poco profonda', en: 'A shallow network' },
    description: {
      it: 'Tre strati con tanh: c’è un solo blocco residuo (lo strato 2). La catena dei fattori è cortissima, quindi la rete semplice e quella con i salti si comportano quasi allo stesso modo.',
      en: 'Three layers with tanh: there is a single residual block (layer 2). The chain of factors is very short, so the plain network and the one with skips behave almost the same.',
    },
    params: { depth: 3, activation: 'tanh', beta: 1, show: 'both', view: 'gradient' },
    prompts: [
      {
        text: { it: 'Passa alla sigmoide.', en: 'Switch to the sigmoid.' },
        apply: { activation: 'sigmoid' },
        explanation: {
          it: 'Con la sigmoide ogni passo all’indietro moltiplica l’errore per circa 0.23. La rete semplice lo fa due volte (r = 0.047); quella con i salti una volta sola (r = 0.21): il blocco in mezzo lascia passare il gradiente, mentre l’ultimo strato non è un blocco e il suo fattore resta.',
          en: 'With the sigmoid every step backward multiplies the error by about 0.23. The plain network does it twice (r = 0.047); the one with skips only once (r = 0.21): the middle block lets the gradient through, while the last layer is not a block and its factor stays.',
        },
        expect: { plainRegime: 'balanced', residualRegime: 'balanced', plainRatio: [0.03, 0.07], residualRatio: [0.15, 0.3] },
      },
      {
        text: { it: 'Porta la profondità a 12.', en: 'Set the depth to 12.' },
        apply: { depth: 12 },
        explanation: {
          it: 'Con la tanh il fattore per strato è vicino a 1 (circa 0.9), quindi anche a 12 strati le due reti hanno r simile (1.3 contro 1.5). La profondità da sola non basta a far svanire il gradiente: serve un fattore lontano da 1, come quello della sigmoide. Nota però la norma totale: 21.7 per la rete con i salti contro 8.5 per quella semplice, perché ogni blocco aggiunge il suo ramo.',
          en: 'With the tanh the factor per layer is close to 1 (about 0.9), so even at 12 layers the two networks have a similar r (1.3 against 1.5). Depth alone does not make the gradient vanish: you need a factor far from 1, like the sigmoid’s. Note the total norm, though: 21.7 for the network with skips against 8.5 for the plain one, because every block adds its branch.',
        },
        expect: { plainRegime: 'balanced', residualRegime: 'balanced', plainRatio: [1.1, 1.5], residualRatio: [1.3, 1.7] },
      },
      {
        text: { it: 'Porta la profondità a 2.', en: 'Set the depth to 2.' },
        apply: { depth: 2 },
        explanation: {
          it: 'Con due strati ci sono solo l’ingresso e l’uscita, nessun blocco: la rete con i salti coincide con quella semplice e le due linee si sovrappongono. Per scrivere y = x + F(x) serve almeno uno strato nascosto.',
          en: 'With two layers there are only the input and the output, no block: the network with skips coincides with the plain one and the two lines overlap. Writing y = x + F(x) needs at least one hidden layer.',
        },
        expect: { identical: true },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Sigmoide profonda', en: 'Deep sigmoid' },
    description: {
      it: 'Venti strati con la sigmoide, la rete della lezione 2.8: nella rete semplice i primi strati ricevono circa 10⁻¹² del gradiente dell’ultimo. Con i salti il gradiente arriva fino all’ingresso.',
      en: 'Twenty layers with the sigmoid, the network of lesson 2.8: in the plain network the first layers receive about 10⁻¹² of the last layer’s gradient. With skips the gradient reaches the input.',
    },
    params: { depth: 20, activation: 'sigmoid', beta: 1, show: 'both', view: 'gradient' },
    prompts: [
      {
        text: { it: 'Porta la profondità a 50.', en: 'Set the depth to 50.' },
        apply: { depth: 50 },
        explanation: {
          it: 'La rete semplice perde 31 ordini di grandezza (r = 5·10⁻³²). Quella con i salti ha r = 0.25, quasi come a 20 strati (0.20): aggiungere blocchi non peggiora il flusso del gradiente, perché ogni blocco moltiplica per 1 + (qualcosa di piccolo).',
          en: 'The plain network loses 31 orders of magnitude (r = 5·10⁻³²). The one with skips has r = 0.25, almost as at 20 layers (0.20): adding blocks does not worsen the flow of the gradient, because every block multiplies by 1 + (something small).',
        },
        expect: { plainRegime: 'vanishing', residualRegime: 'balanced', plainRatio: [1e-33, 1e-30], residualRatio: [0.2, 0.3] },
      },
      {
        text: { it: 'Passa alla ReLU.', en: 'Switch to ReLU.' },
        apply: { activation: 'relu' },
        explanation: {
          it: 'Con la ReLU e β = 1 il gradiente non svanisce, ma esplode: ogni blocco moltiplica la norma dell’errore per circa √2 (la scala di He rende la parte F grande quanto x), e a 20 strati l’errore δ al primo strato è 7·10³ volte quello dell’ultimo e la norma totale 4.5·10⁸, contro 2·10² della rete semplice. Un salto senza freno non basta: serve un ramo meno forte.',
          en: 'With ReLU and β = 1 the gradient does not vanish, it explodes: each block multiplies the norm of the error by about √2 (He’s scale makes the F part as large as x), and at 20 layers the error δ at the first layer is 7·10³ times that of the last and the total norm 4.5·10⁸, against 2·10² for the plain network. A skip with no brake is not enough: the branch has to be weaker.',
        },
        expect: { plainRegime: 'balanced', residualRegime: 'exploding' },
      },
      {
        text: { it: 'Con la ReLU, abbassa β a 0.3.', en: 'With ReLU, lower β to 0.3.' },
        apply: { activation: 'relu', beta: 0.3 },
        explanation: {
          it: 'Con β = 0.3 il ramo pesa un decimo in energia (β² = 0.09): il fattore per blocco scende a circa 1.1 e la norma totale a 4·10², dello stesso ordine di quella della rete semplice. Ridurre il ramo, o inizializzarlo vicino a zero, è una pratica comune nelle reti residue profonde.',
          en: 'With β = 0.3 the branch weighs a tenth in energy (β² = 0.09): the factor per block drops to about 1.1 and the total norm to 4·10², the same order as the plain network’s. Shrinking the branch, or initializing it near zero, is common practice in deep residual networks.',
        },
        expect: { plainRegime: 'balanced', residualRegime: 'balanced', residualTotalBelow: 1000 },
      },
      {
        text: { it: 'Apri il paesaggio della loss.', en: 'Open the loss landscape.' },
        apply: { view: 'landscape' },
        explanation: {
          it: 'La rete semplice a 20 strati sigmoide non ha imparato: dopo 1500 passi di Adam resta a ℒ = ln 2 ≈ 0.693 (uscita costante) e la sezione è un piano senza pendenza. Con i salti la stessa rete arriva a ℒ ≈ 4·10⁻⁴ ed è circondata da una valle.',
          en: 'The 20-layer sigmoid plain network has not learned: after 1500 Adam steps it stays at ℒ = ln 2 ≈ 0.693 (constant output) and the slice is a plane with no slope. With skips the same network reaches ℒ ≈ 4·10⁻⁴ and sits inside a valley.',
        },
        expect: {
          landscape: { betaUsed: 1, plainStuckAtChance: true, plainGoodShareAtMost: 0.01, residualGoodShareAtLeast: 0.6, residualMedianAtMost: 0.3 },
        },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Paesaggi della loss', en: 'Loss landscapes' },
    description: {
      it: 'Quattordici strati con tanh e β = 0.3. Le norme dei gradienti per strato sono simili nelle due reti, ma il paesaggio della loss attorno al punto raggiunto dall’addestramento no: apri la vista Paesaggio.',
      en: 'Fourteen layers with tanh and β = 0.3. The gradient norms per layer are similar in the two networks, but the loss landscape around the point the training reached is not: open the Landscape view.',
    },
    params: { depth: 14, activation: 'tanh', beta: 0.3, show: 'both', view: 'gradient' },
    prompts: [
      {
        text: { it: 'Apri il paesaggio della loss.', en: 'Open the loss landscape.' },
        apply: { view: 'landscape' },
        explanation: {
          it: 'Entrambe le reti hanno ℒ ≈ 0 nel punto centrale, ma la rete semplice sta in una valle stretta: solo il 21% della sezione ha ℒ ≤ 0.3 e la mediana è 1.98. Con i salti la valle è larga: 70% e mediana 0.19. Spostare i pesi del 50% rovina la rete semplice molto più di quella residua.',
          en: 'Both networks have ℒ ≈ 0 at the center, but the plain network sits in a narrow valley: only 21% of the slice has ℒ ≤ 0.3 and the median is 1.98. With skips the valley is wide: 70% and a median of 0.19. Moving the weights by 50% ruins the plain network much more than the residual one.',
        },
        expect: {
          landscape: { betaUsed: 0.3, plainMedianAtLeast: 1.5, residualMedianAtMost: 0.3, plainGoodShareAtMost: 0.3, residualGoodShareAtLeast: 0.6 },
        },
      },
      {
        text: { it: 'Passa a β = 1 e guarda il paesaggio.', en: 'Switch to β = 1 and look at the landscape.' },
        apply: { beta: 1, view: 'landscape' },
        explanation: {
          it: 'Con β = 1 la valle della rete residua è ancora più larga di quella semplice, ma meno di prima: 51% della sezione sotto 0.3 contro 70%, mediana 0.30 contro 0.19. I salti aiutano, ma la forza del ramo conta: un ramo troppo forte irrigidisce di nuovo il paesaggio.',
          en: 'With β = 1 the valley of the residual network is still wider than the plain one, but less than before: 51% of the slice under 0.3 against 70%, median 0.30 against 0.19. Skips help, but the strength of the branch matters: a branch that is too strong makes the landscape rough again.',
        },
        expect: {
          landscape: { betaUsed: 1, plainMedianAtLeast: 1.5, residualMedianAtMost: 0.4, plainGoodShareAtMost: 0.3, residualGoodShareAtLeast: 0.45 },
        },
      },
      {
        text: { it: 'Resta sulle norme dei gradienti e porta la profondità a 50.', en: 'Stay on the gradient norms and set the depth to 50.' },
        apply: { depth: 50 },
        explanation: {
          it: 'Anche con 50 strati le norme dei gradienti dei pesi restano vicine a 1 per entrambe le reti (r = 1.3 per la semplice, 1.7 per quella con i salti). La differenza tra le due reti non si vede qui: sta nella forma del paesaggio. Le norme per strato non raccontano tutta la storia dell’addestrabilità.',
          en: 'Even with 50 layers the gradient norms of the weights stay close to 1 for both networks (r = 1.3 for the plain one, 1.7 for the one with skips). The difference between the two does not show here: it lies in the shape of the landscape. Norms per layer do not tell the whole story of trainability.',
        },
        expect: { plainRegime: 'balanced', residualRegime: 'balanced', plainRatio: [1.1, 1.5], residualRatio: [1.5, 1.9] },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): RcScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
