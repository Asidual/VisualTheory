import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { LossParams } from './model';

export type { LossParams };

export interface LossPrompt extends GuidedPromptData<LossParams> {
  /** Numbers the explanation quotes, keyed like `computeMetrics`; checked by scenarios.test.ts. */
  expect: Record<string, number>;
}

export type LossScenario = ScenarioData<LossParams, LossPrompt>;

const base: LossParams = { view: 'prediction', target: 1, p: 0.5, z: 0, logits: [0, 0, 0], cls: 0 };

export const scenarios: LossScenario[] = [
  {
    id: 'easy',
    title: { it: 'Una predizione, tre perdite', en: 'One prediction, three losses' },
    description: {
      it: 'Il valore vero è y = 1. Trascina la predizione ŷ e confronta MSE, MAE ed entropia incrociata binaria (BCE): lo stesso errore costa quantità diverse, e anche le pendenze (i gradienti) sono molto diverse.',
      en: 'The true value is y = 1. Drag the prediction ŷ and compare MSE, MAE and binary cross-entropy (BCE): the same error costs different amounts, and the slopes (the gradients) differ a lot too.',
    },
    params: { ...base, view: 'prediction', target: 1, p: 0.5 },
    prompts: [
      {
        text: {
          it: 'Porta la predizione a 0.9: quanto costa un errore piccolo?',
          en: 'Set the prediction to 0.9: how much does a small error cost?',
        },
        apply: { p: 0.9 },
        explanation: {
          it: 'L’errore è 0.1: MSE = 0.1² = 0.01, MAE = 0.1, BCE = −ln 0.9 ≈ 0.105. Sono tutte piccole: il modello ha ragione e lo sa.',
          en: 'The error is 0.1: MSE = 0.1² = 0.01, MAE = 0.1, BCE = −ln 0.9 ≈ 0.105. All three are small: the model is right and knows it.',
        },
        expect: { mse: 0.01, mae: 0.1, bce: 0.1054 },
      },
      {
        text: {
          it: 'Ora porta la predizione a 0.1: il modello sbaglia con decisione.',
          en: 'Now set the prediction to 0.1: the model is confidently wrong.',
        },
        apply: { p: 0.1 },
        explanation: {
          it: 'BCE = −ln 0.1 ≈ 2.303, MSE = 0.81. Guarda le pendenze: ∂BCE/∂ŷ = −10 contro ∂MSE/∂ŷ = −1.8, cioè 5.6 volte più forte. La BCE spinge molto di più dove l’errore è grave.',
          en: 'BCE = −ln 0.1 ≈ 2.303, MSE = 0.81. Look at the slopes: ∂BCE/∂ŷ = −10 against ∂MSE/∂ŷ = −1.8, which is 5.6 times stronger. BCE pushes much harder where the mistake is serious.',
        },
        expect: { bce: 2.3026, mse: 0.81, dBce: -10, dMse: -1.8 },
      },
      {
        text: {
          it: 'Spingila ancora: 0.01. Cosa fanno la curva MSE e la curva BCE?',
          en: 'Push it further: 0.01. What do the MSE curve and the BCE curve do?',
        },
        apply: { p: 0.01 },
        explanation: {
          it: 'La MSE è quasi al massimo (0.98) e la sua pendenza (−1.98) è praticamente quella di ŷ = 0.1 (−1.8). La BCE sale a 4.6 e la pendenza a −100: la curva esce dal grafico, perché −ln ŷ diverge per ŷ → 0. Essere sicuri e sbagliare non ha un tetto.',
          en: 'The MSE is almost at its maximum (0.98) and its slope (−1.98) is practically the one at ŷ = 0.1 (−1.8). BCE climbs to 4.6 and the slope to −100: the curve leaves the chart, because −ln ŷ diverges as ŷ → 0. Being confident and wrong has no ceiling.',
        },
        expect: { mse: 0.9801, bce: 4.6052, dMse: -1.98, dBce: -100 },
      },
      {
        text: {
          it: 'Avvicinati al bersaglio: 0.99. Quale pendenza resta forte?',
          en: 'Get close to the target: 0.99. Which slope stays strong?',
        },
        apply: { p: 0.99 },
        explanation: {
          it: 'La MAE ha ancora pendenza −1, come a 0.5: spinge con la stessa forza anche a un millimetro dal bersaglio, e con passi fissi rischia di rimbalzare attorno ad esso. La MSE si spegne dolcemente (−0.02) e si assesta.',
          en: 'The MAE still has slope −1, same as at 0.5: it pushes just as hard a hair away from the target, and with fixed-size steps it can bounce around it. The MSE fades out gently (−0.02) and settles.',
        },
        expect: { dMae: -1, dMse: -0.02, mae: 0.01 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Il classificatore: MSE contro entropia incrociata', en: 'The classifier: MSE versus cross-entropy' },
    description: {
      it: 'Un neurone calcola il logit z e dà la probabilità ŷ = σ(z); il valore vero è y = 1. Trascina z e confronta la pendenza rispetto a z della MSE e della BCE: è quella che la discesa del gradiente usa per aggiornare i pesi.',
      en: 'A neuron computes the logit z and outputs the probability ŷ = σ(z); the true value is y = 1. Drag z and compare the slope with respect to z of MSE and BCE: that is the one gradient descent uses to update the weights.',
    },
    params: { ...base, view: 'classifier', target: 1, z: 0 },
    prompts: [
      {
        text: {
          it: 'Porta il logit a z = 2 (ŷ ≈ 0.88): il neurone ha ragione.',
          en: 'Set the logit to z = 2 (ŷ ≈ 0.88): the neuron is right.',
        },
        apply: { z: 2 },
        explanation: {
          it: 'Qui ∂BCE/∂z = σ(z) − y ≈ −0.119 e ∂MSE/∂z ≈ −0.025. Entrambe le spinte sono deboli, come deve essere: c’è poco da correggere.',
          en: 'Here ∂BCE/∂z = σ(z) − y ≈ −0.119 and ∂MSE/∂z ≈ −0.025. Both pushes are weak, as they should be: there is little to correct.',
        },
        expect: { p: 0.8808, dBce: -0.1192, dMse: -0.02503 },
      },
      {
        text: {
          it: 'Ora z = −2 (ŷ ≈ 0.12): il neurone sbaglia.',
          en: 'Now z = −2 (ŷ ≈ 0.12): the neuron is wrong.',
        },
        apply: { z: -2 },
        explanation: {
          it: '∂BCE/∂z ≈ −0.881, ∂MSE/∂z ≈ −0.185. La MSE spinge già 4.8 volte meno (rapporto 0.21), perché al gradiente 2(ŷ − y) si moltiplica ŷ(1 − ŷ) ≤ 1/4.',
          en: '∂BCE/∂z ≈ −0.881, ∂MSE/∂z ≈ −0.185. The MSE already pushes 4.8 times less (ratio 0.21), because the gradient 2(ŷ − y) gets multiplied by ŷ(1 − ŷ) ≤ 1/4.',
        },
        expect: { dBce: -0.8808, dMse: -0.18496, ratio: 0.21 },
      },
      {
        text: {
          it: 'Porta il logit a z = −6: il neurone è sicuro e sbaglia (ŷ ≈ 0.0025).',
          en: 'Set the logit to z = −6: the neuron is confident and wrong (ŷ ≈ 0.0025).',
        },
        apply: { z: -6 },
        explanation: {
          it: 'La BCE ha pendenza ≈ −0.998, la spinta massima. La MSE ≈ −0.0049, circa 200 volte meno, anche se la sua perdita è 0.995, quasi il massimo. La sigmoide è satura (σ′ ≈ 0): la MSE non “sente” l’errore e l’apprendimento si blocca.',
          en: 'BCE has slope ≈ −0.998, the maximum push. The MSE has ≈ −0.0049, about 200 times less, even though its loss is 0.995, nearly the maximum. The sigmoid is saturated (σ′ ≈ 0): the MSE does not “feel” the error and learning stalls.',
        },
        expect: { p: 0.002473, dBce: -0.99753, dMse: -0.0049208, ratio: 0.004933 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Tre classi: softmax e cross-entropy', en: 'Three classes: softmax and cross-entropy' },
    description: {
      it: 'Tre classi. I logit z₁, z₂, z₃ diventano probabilità con la softmax; la classe vera è la 1. La perdita è −ln p₁ e il gradiente rispetto ai logit è p − onehot: una forma semplicissima.',
      en: 'Three classes. The logits z₁, z₂, z₃ become probabilities through the softmax; the true class is 1. The loss is −ln p₁ and the gradient with respect to the logits is p − onehot: a strikingly simple form.',
    },
    params: { ...base, view: 'multiclass', logits: [0, 0, 0], cls: 0 },
    prompts: [
      {
        text: {
          it: 'Alza il logit della classe vera a z₁ = 2.',
          en: 'Raise the true class logit to z₁ = 2.',
        },
        apply: { logits: [2, 0, 0] },
        explanation: {
          it: 'p₁ ≈ 0.787, perdita = −ln 0.787 ≈ 0.240. Il gradiente è (−0.213, +0.107, +0.107): la componente negativa dice “alza z₁”, le positive “abbassa z₂ e z₃” in parti uguali. Sommano a zero.',
          en: 'p₁ ≈ 0.787, loss = −ln 0.787 ≈ 0.240. The gradient is (−0.213, +0.107, +0.107): the negative component says “raise z₁”, the positive ones “lower z₂ and z₃” equally. They sum to zero.',
        },
        expect: { p0: 0.787, ce: 0.2395, g0: -0.2130, g1: 0.1065 },
      },
      {
        text: {
          it: 'Rendi il modello sicuro della classe sbagliata: z₂ = 3.',
          en: 'Make the model confident about the wrong class: z₂ = 3.',
        },
        apply: { logits: [0, 3, 0] },
        explanation: {
          it: 'p = (0.045, 0.909, 0.045) e la perdita è 3.09, quasi il triplo di ln 3 ≈ 1.10 che si ottiene tirando a caso. Il gradiente è (−0.955, +0.909, +0.045): quasi al massimo sulla classe vera e su quella colpevole.',
          en: 'p = (0.045, 0.909, 0.045) and the loss is 3.09, nearly triple the ln 3 ≈ 1.10 of random guessing. The gradient is (−0.955, +0.909, +0.045): close to maximal on the true class and on the culprit.',
        },
        expect: { ce: 3.0949, g0: -0.9547, g1: 0.9094 },
      },
      {
        text: {
          it: 'Imposta tutti e tre i logit a 5.',
          en: 'Set all three logits to 5.',
        },
        apply: { logits: [5, 5, 5] },
        explanation: {
          it: 'Non cambia nulla rispetto a (0, 0, 0): la softmax dipende solo dalle differenze tra i logit, quindi sommare la stessa costante a tutti non la sposta. Le tre classi sono equiprobabili e la perdita vale ln 3 ≈ 1.099, il livello del caso.',
          en: 'Nothing changes compared with (0, 0, 0): the softmax depends only on the differences between logits, so adding the same constant to all of them does not move it. The three classes are equally likely and the loss is ln 3 ≈ 1.099, the chance level.',
        },
        expect: { ce: 1.0986, p0: 0.3333 },
      },
      {
        text: {
          it: 'Tieni z = (0, 3, 0) ma cambia la classe vera: scegli la classe 2.',
          en: 'Keep z = (0, 3, 0) but change the true class: choose class 2.',
        },
        apply: { logits: [0, 3, 0], cls: 1 },
        explanation: {
          it: 'Stesse probabilità di prima, etichetta diversa: ora il modello ha ragione con p₂ ≈ 0.909 e la perdita scende a −ln 0.909 ≈ 0.095. La perdita non è una proprietà della predizione, ma del confronto con la verità.',
          en: 'Same probabilities as before, different label: now the model is right with p₂ ≈ 0.909 and the loss drops to −ln 0.909 ≈ 0.095. The loss is not a property of the prediction alone, but of its comparison with the truth.',
        },
        expect: { ce: 0.0953, p1: 0.9094 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): LossScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
