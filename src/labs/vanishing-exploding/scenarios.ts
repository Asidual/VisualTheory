import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { Params, Regime } from './model';

export type VgParams = Params;

/** What running a prompt must produce; checked by scenarios.test.ts against the real model. */
export interface VgExpect {
  regime?: Regime;
  /** Bounds on r = ‖g⁽¹⁾‖ / ‖g⁽ᴸ⁾‖ (weight gradients). */
  ratioMin?: number;
  ratioMax?: number;
  clipped?: boolean;
  /** Bounds on the total norm after clipping. */
  totalAfterMin?: number;
  totalAfterMax?: number;
}

export interface VgPrompt extends GuidedPromptData<VgParams> {
  expect: VgExpect;
}

export type VgScenario = ScenarioData<VgParams, VgPrompt>;

/** The preview: a sigmoid network, so that the bars visibly melt away toward the input. */
export const previewParams: VgParams = { depth: 12, activation: 'sigmoid', scale: 1, clip: false, threshold: 10 };

export const scenarios: VgScenario[] = [
  {
    id: 'easy',
    title: { it: 'Rete poco profonda', en: 'A shallow network' },
    description: {
      it: 'Tre strati con tanh e pesi alla scala di Xavier. Il segnale attraversa pochi prodotti di derivate: le barre hanno più o meno la stessa altezza in tutti gli strati.',
      en: 'Three layers with tanh and Xavier-scale weights. The signal goes through few products of derivatives: the bars have about the same height in every layer.',
    },
    params: { depth: 3, activation: 'tanh', scale: 1, clip: false, threshold: 10 },
    prompts: [
      {
        text: { it: 'Cambia l’attivazione in sigmoide, restando a 3 strati.', en: 'Change the activation to sigmoid, still with 3 layers.' },
        apply: { activation: 'sigmoid' },
        explanation: {
          it: 'Ogni strato nascosto moltiplica il segnale per circa 0.22 (σ′ ≤ 1/4). Con soli 3 strati lo strato 1 riceve già 21 volte meno gradiente dell’ultimo: r ≈ 0.047.',
          en: 'Every hidden layer multiplies the signal by about 0.22 (σ′ ≤ 1/4). With only 3 layers, layer 1 already gets 21 times less gradient than the last one: r ≈ 0.047.',
        },
        expect: { regime: 'balanced', ratioMin: 0.03, ratioMax: 0.06 },
      },
      {
        text: { it: 'Con la sigmoide, porta la profondità a 10.', en: 'With the sigmoid, raise the depth to 10.' },
        apply: { activation: 'sigmoid', depth: 10 },
        explanation: {
          it: 'Nove fattori da circa 0.24: lo strato 1 riceve circa tre milionesimi del gradiente dell’ultimo (r ≈ 3.3·10⁻⁶). Quasi nessun aggiornamento arriva ai primi strati.',
          en: 'Nine factors of about 0.24: layer 1 gets about three millionths of the gradient of the last layer (r ≈ 3.3·10⁻⁶). Almost no update reaches the first layers.',
        },
        expect: { regime: 'vanishing', ratioMin: 1e-6, ratioMax: 1e-5 },
      },
      {
        text: { it: 'Con tanh, porta la profondità a 30.', en: 'With tanh, raise the depth to 30.' },
        apply: { depth: 30 },
        explanation: {
          it: 'Con pesi alla scala di Xavier la tanh mantiene le barre allo stesso livello anche a 30 strati (r ≈ 1.4): il problema non è la profondità in sé, ma il prodotto dei fattori per strato.',
          en: 'With Xavier-scale weights tanh keeps the bars at the same level even with 30 layers (r ≈ 1.4): depth alone is not the problem, the product of the per-layer factors is.',
        },
        expect: { regime: 'balanced', ratioMin: 0.5, ratioMax: 3 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Sigmoide profonda', en: 'A deep sigmoid network' },
    description: {
      it: 'Venti strati con la sigmoide. Ogni derivata vale al massimo 1/4: il gradiente dell’ultimo strato è di ordine 1, quello del primo è dodici ordini di grandezza più piccolo.',
      en: 'Twenty layers with the sigmoid. Every derivative is at most 1/4: the gradient of the last layer is of order 1, the one of the first layer is twelve orders of magnitude smaller.',
    },
    params: { depth: 20, activation: 'sigmoid', scale: 1, clip: false, threshold: 10 },
    prompts: [
      {
        text: { it: 'Passa alla ReLU (con scala He).', en: 'Switch to ReLU (with He scale).' },
        apply: { activation: 'relu' },
        explanation: {
          it: 'La ReLU ha derivata 1 dove è attiva, e la scala He compensa il fatto che metà delle unità è spenta: il fattore per strato è circa 1 e le barre tornano allo stesso livello (r ≈ 2.5).',
          en: 'ReLU has derivative 1 where it is active, and the He scale makes up for the half of the units that are off: the per-layer factor is about 1 and the bars are level again (r ≈ 2.5).',
        },
        expect: { regime: 'balanced', ratioMin: 1, ratioMax: 5 },
      },
      {
        text: { it: 'Resta sulla sigmoide e porta la profondità a 5.', en: 'Stay on the sigmoid and set the depth to 5.' },
        apply: { depth: 5 },
        explanation: {
          it: 'Bastano cinque strati: quattro fattori da circa 0.23 danno r ≈ 2.7·10⁻³, cioè lo strato 1 riceve 370 volte meno gradiente dell’ultimo.',
          en: 'Five layers are enough: four factors of about 0.23 give r ≈ 2.7·10⁻³, so layer 1 gets 370 times less gradient than the last one.',
        },
        expect: { regime: 'vanishing', ratioMin: 2e-3, ratioMax: 4e-3 },
      },
      {
        text: { it: 'Attiva il clipping con soglia τ = 1.', en: 'Turn clipping on with threshold τ = 1.' },
        apply: { clip: true, threshold: 1 },
        explanation: {
          it: 'Il clipping riduce la norma totale da 6.7 a 1, ma moltiplica tutti gli strati per lo stesso fattore (0.15): il rapporto r resta 1.4·10⁻¹² e il primo strato continua a non imparare. Il clipping cura le esplosioni, non le sparizioni.',
          en: 'Clipping brings the total norm from 6.7 down to 1, but multiplies every layer by the same factor (0.15): the ratio r stays 1.4·10⁻¹² and the first layer still does not learn. Clipping cures explosions, not vanishing.',
        },
        expect: { regime: 'vanishing', clipped: true, ratioMax: 2e-12, totalAfterMin: 0.999, totalAfterMax: 1.001 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Pesi troppo grandi', en: 'Weights that are too large' },
    description: {
      it: 'Venticinque strati con tanh e pesi tre volte più grandi di Xavier. Il fattore per strato supera 1: il gradiente cresce verso l’ingresso e il clipping (soglia τ = 10) ne limita la norma totale.',
      en: 'Twenty-five layers with tanh and weights three times larger than Xavier. The per-layer factor exceeds 1: the gradient grows toward the input and clipping (threshold τ = 10) caps its total norm.',
    },
    params: { depth: 25, activation: 'tanh', scale: 3, clip: true, threshold: 10 },
    prompts: [
      {
        text: { it: 'Riporta la scala dei pesi a 1 (Xavier).', en: 'Bring the weight scale back to 1 (Xavier).' },
        apply: { scale: 1 },
        explanation: {
          it: 'Con pesi alla scala giusta le barre tornano a un livello comune (r ≈ 1.7), la norma totale scende da 2·10⁴ a 4.3 e il clipping non interviene più: era il sintomo di un’inizializzazione sbagliata.',
          en: 'With weights at the right scale the bars are level again (r ≈ 1.7), the total norm drops from 2·10⁴ to 4.3 and clipping no longer acts: it was treating the symptom of a bad initialization.',
        },
        expect: { regime: 'balanced', clipped: false, ratioMin: 0.5, ratioMax: 5 },
      },
      {
        text: { it: 'Alza la soglia di clipping a τ = 1000.', en: 'Raise the clipping threshold to τ = 1000.' },
        apply: { threshold: 1000 },
        explanation: {
          it: 'La norma totale resta limitata a 1000 invece di 2·10⁴. Il clipping scala tutti gli strati dello stesso fattore (0.048): la forma delle barre, e quindi r ≈ 616, non cambia. Cambia solo la lunghezza del passo.',
          en: 'The total norm is capped at 1000 instead of 2·10⁴. Clipping scales every layer by the same factor (0.048): the shape of the bars, and so r ≈ 616, does not change. Only the length of the step does.',
        },
        expect: { regime: 'exploding', clipped: true, ratioMin: 500, ratioMax: 700, totalAfterMin: 999, totalAfterMax: 1001 },
      },
      {
        text: { it: 'Passa alla ReLU, tenendo la scala 3 (poi guarda “Segnale δ”).', en: 'Switch to ReLU, keeping scale 3 (then look at “Signal δ”).' },
        apply: { activation: 'relu' },
        explanation: {
          it: 'Le barre dei pesi sembrano piatte (r ≈ 2.6) ma sono enormi: la norma totale prima del clipping è circa 7·10²⁵. Nella vista “Segnale δ” il segnale d’errore cresce di circa 3 volte a ogni strato verso l’ingresso, ma le attivazioni crescono nello stesso modo in avanti, e nel gradiente dei pesi i due effetti si compensano.',
          en: 'The weight bars look flat (r ≈ 2.6) but they are enormous: the total norm before clipping is about 7·10²⁵. In the “Signal δ” view the error signal grows by about 3 times per layer toward the input, but the activations grow in the same way going forward, and in the weight gradient the two effects cancel out.',
        },
        expect: { regime: 'exploding', clipped: true, ratioMax: 10, totalAfterMin: 9.99, totalAfterMax: 10.01 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): VgScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
