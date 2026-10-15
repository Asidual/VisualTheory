import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { HAND, defaultHand, type HandParams } from './hand';
import { defaultClip, type ClipParams } from './clip';
import { defaultSimclr, type SimclrParams } from './simclr';

/** Closed interval [low, high] that a measured value must fall in (checked by scenarios.test.ts). */
export type Range = readonly [number, number];

export interface HandPrompt extends GuidedPromptData<HandParams> {
  /** What the prompt must produce for the selected row; ranges because the text rounds the numbers. */
  expect: { pPos: Range; loss: Range; gradPos?: Range; hardest?: number; shareHardest?: Range };
}

export interface SimclrPrompt extends GuidedPromptData<SimclrParams> {
  /** State after the whole run (300 steps): ranges, never exact digits (the run is a training). */
  expect: { unif?: Range; acc?: Range; align?: Range };
}

export interface ClipPrompt extends GuidedPromptData<ClipParams> {
  /** State after the whole run (200 steps), plus the accuracy of the untrained encoders (`start`). */
  expect: { start?: Range; zeroShot?: Range; loss?: Range; topProb?: Range };
}

export type HandScenario = ScenarioData<HandParams, HandPrompt>;
export type SimclrScenario = ScenarioData<SimclrParams, SimclrPrompt>;
export type ClipScenario = ScenarioData<ClipParams, ClipPrompt>;

/** Positives of the batch with the first one moved to `deg`. */
const movedPositive = (deg: number): number[] => [deg, ...HAND.positives.slice(1)];

export const easy: HandScenario = {
  id: 'easy',
  title: { it: 'InfoNCE a mano', en: 'InfoNCE by hand' },
  description: {
    it: 'Sei punti sulla circonferenza, ciascuno con la sua vista aumentata (il positivo). La matrice mostra quanto ogni àncora somiglia a ogni positivo: la diagonale è la coppia giusta, il resto sono i negativi. Scegli una riga e guarda la softmax con temperatura τ.',
    en: 'Six points on the circle, each with its own augmented view (the positive). The matrix shows how much each anchor resembles each positive: the diagonal is the right pair, everything else is a negative. Pick a row and look at the softmax with temperature τ.',
  },
  params: defaultHand,
  prompts: [
    {
      text: {
        it: 'Imposta τ = 1 e guarda la riga 1: quanta probabilità prende il positivo?',
        en: 'Set τ = 1 and look at row 1: how much probability does the positive get?',
      },
      apply: { tau: 1 },
      explanation: {
        it: 'Con τ = 1 la softmax è morbida: il positivo (item 1, 8° di distanza) prende circa il 33 % e l’item 2, che è a 25°, quasi il 30 %. La loss è circa 1.12, appena sotto il livello del caso ln 6 ≈ 1.79.',
        en: 'With τ = 1 the softmax is soft: the positive (item 1, 8° away) gets about 33 % and item 2, which is 25° away, almost 30 %. The loss is about 1.12, just below chance level ln 6 ≈ 1.79.',
      },
      expect: { pPos: [0.31, 0.35], loss: [1.05, 1.2], hardest: 1, shareHardest: [0.4, 0.5] },
    },
    {
      text: {
        it: 'Ora τ = 0.1: chi riceve il resto della probabilità, e quanta spinta prende?',
        en: 'Now τ = 0.1: who gets the rest of the probability, and how much of the push?',
      },
      apply: { tau: 0.1 },
      explanation: {
        it: 'Il positivo sale a circa il 70 % e quasi tutto il resto va a un solo negativo, l’item 2: la sua quota della spinta sui negativi è oltre il 99 %. Gli altri quattro negativi sono ormai ignorati. La loss scende a circa 0.36.',
        en: 'The positive rises to about 70 % and almost all the rest goes to a single negative, item 2: its share of the push on the negatives is above 99 %. The other four negatives are now ignored. The loss drops to about 0.36.',
      },
      expect: { pPos: [0.67, 0.72], loss: [0.33, 0.39], hardest: 1, shareHardest: [0.99, 1] },
    },
    {
      text: {
        it: 'Con τ = 0.1, sposta il positivo dell’item 1 a 150°: la coppia giusta ora è lontana.',
        en: 'With τ = 0.1, move item 1’s positive to 150°: the right pair is now far apart.',
      },
      apply: { tau: 0.1, positives: movedPositive(150) },
      explanation: {
        it: 'Il positivo ha somiglianza −0.64 e probabilità quasi 0: la loss sale a circa 15.5. Il gradiente sulla somiglianza del positivo vale (p − 1)/τ ≈ −10, cioè −1/τ: non può essere più forte di così, ma cresce quando τ si abbassa.',
        en: 'The positive has similarity −0.64 and probability close to 0: the loss climbs to about 15.5. The gradient on the positive’s similarity is (p − 1)/τ ≈ −10, that is −1/τ: it cannot be stronger than that, but it grows as τ shrinks.',
      },
      expect: { pPos: [0, 0.001], loss: [15.2, 15.8], gradPos: [-10.001, -9.99], hardest: 1 },
    },
  ],
};

export const medium: SimclrScenario = {
  id: 'medium',
  title: { it: 'SimCLR dal vivo', en: 'SimCLR live' },
  description: {
    it: 'Quattro gruppi di punti in 8 dimensioni. Un piccolo encoder li proietta sulla circonferenza e viene addestrato con NT-Xent su due viste aumentate (rumore e maschere) di ogni punto. I colori sono le classi nascoste: servono solo a te, l’addestramento non le vede mai.',
    en: 'Four groups of points in 8 dimensions. A small encoder maps them to the circle and is trained with NT-Xent on two augmented views (noise and masks) of every point. The colors are the hidden classes: they are only for you, training never sees them.',
  },
  params: defaultSimclr,
  prompts: [
    {
      text: {
        it: 'Attiva «senza negativi» (solo allineamento) e lascia correre l’addestramento fino al passo 300.',
        en: 'Turn on “no negatives” (alignment only) and let the training run to step 300.',
      },
      apply: { negatives: false },
      explanation: {
        it: 'Le due viste di ogni punto si avvicinano fino a coincidere (allineamento circa 0), ma lo fa anche tutto il resto: i punti collassano in un solo punto, l’uniformità sale verso 0 e le classi si mescolano (l’accuratezza 5-NN crolla verso il livello del caso, 25 %). Senza negativi la soluzione banale vince.',
        en: 'The two views of each point move together until they coincide (alignment about 0), but so does everything else: the points collapse to a single point, uniformity rises toward 0 and the classes get mixed (the 5-NN accuracy drops toward chance level, 25 %). Without negatives the trivial solution wins.',
      },
      expect: { unif: [-0.1, 0], acc: [0, 0.5], align: [0, 0.05] },
    },
    {
      text: {
        it: 'Porta la temperatura a τ = 0.05 e lascia correre l’addestramento fino al passo 300.',
        en: 'Set the temperature to τ = 0.05 and let the training run to step 300.',
      },
      apply: { tau: 0.05 },
      explanation: {
        it: 'Con τ molto piccola la loss guarda quasi solo i negativi più vicini. In questo piccolo esempio i punti si ammassano in un arco ristretto della circonferenza (un centinaio di gradi), con le classi sovrapposte: l’allineamento diventa molto basso ma l’uniformità resta lontana dal valore della circonferenza uniforme (−1.57) e l’accuratezza finale è più bassa che con τ = 0.5.',
        en: 'With a very small τ the loss looks almost only at the nearest negatives. In this small example the points bunch up in a narrow arc of the circle (about a hundred degrees), with the classes overlapping: alignment becomes very low but uniformity stays far from the value of the uniform circle (−1.57) and the final accuracy is lower than with τ = 0.5.',
      },
      expect: { unif: [-0.8, 0], acc: [0, 0.8], align: [0, 0.15] },
    },
  ],
};

export const hard: ClipScenario = {
  id: 'hard',
  title: { it: 'CLIP in miniatura', en: 'CLIP in miniature' },
  description: {
    it: 'Sei classi di «immagini» (8 numeri) e le loro «didascalie» (una parola). Due encoder lineari le portano sulla stessa circonferenza e sono addestrati con la loss simmetrica su batch con una coppia per classe. Poi si classificano immagini nuove senza etichette: vince il prompt «una foto di un …» più simile.',
    en: 'Six classes of “images” (8 numbers) and their “captions” (one word). Two linear encoders map them to the same circle and are trained with the symmetric loss on batches with one pair per class. Then new images are classified without labels: the most similar prompt “a photo of a …” wins.',
  },
  params: defaultClip,
  prompts: [
    {
      text: {
        it: 'Con τ = 0.07 (il valore iniziale di CLIP) lascia correre l’addestramento: come cresce l’accuratezza zero-shot?',
        en: 'With τ = 0.07 (CLIP’s initial value) let the training run: how does the zero-shot accuracy grow?',
      },
      apply: { tau: 0.07 },
      explanation: {
        it: 'All’inizio gli encoder sono casuali e la scelta del prompt è quasi un tiro a sorte (circa 1 su 6). Dopo 200 passi l’accuratezza zero-shot è sopra il 90 % e la loss simmetrica è bassa: nessuna etichetta di classe è mai stata usata, solo le coppie.',
        en: 'At the start the encoders are random and choosing the prompt is almost a lottery (about 1 in 6). After 200 steps the zero-shot accuracy is above 90 % and the symmetric loss is low: no class label was ever used, only the pairs.',
      },
      expect: { start: [0, 0.3], zeroShot: [0.9, 1], loss: [0, 0.3] },
    },
    {
      text: {
        it: 'Porta τ a 1 e lascia correre fino al passo 200: l’accuratezza cambia? E la sicurezza della previsione?',
        en: 'Set τ to 1 and let it run to step 200: does the accuracy change? And the confidence of the prediction?',
      },
      apply: { tau: 1 },
      explanation: {
        it: 'Riaddestrando da capo con τ = 1, in questo esempio l’accuratezza resta simile (sopra il 90 %), ma la fiducia cambia: dividendo per τ = 1 la softmax resta quasi piatta (per l’immagine di prova mostrata la classe più probabile sta sotto il 50 %) e la loss non scende sotto circa 1, perché con un coseno al massimo 1 il positivo non può dominare. Che τ non cambi la classe prevista si vede a encoder fissi: a fine addestramento muovi lo slider di τ e guarda la softmax appiattirsi o stringersi mentre la classe prevista resta la stessa.',
        en: 'Retraining from scratch with τ = 1, in this example the accuracy stays similar (above 90 %), but the confidence changes: dividing by τ = 1 leaves the softmax almost flat (for the test image shown the most probable class stays below 50 %) and the loss does not go below about 1, because with a cosine of at most 1 the positive cannot dominate. That τ does not change the predicted class shows up with the encoders fixed: after the training, move the τ slider and watch the softmax flatten or sharpen while the predicted class stays the same.',
      },
      expect: { zeroShot: [0.9, 1], loss: [1, 1.3], topProb: [0, 0.5] },
    },
    {
      text: {
        it: 'Prova una temperatura molto bassa, τ = 0.02, e lascia correre fino al passo 200.',
        en: 'Try a very low temperature, τ = 0.02, and let it run to step 200.',
      },
      apply: { tau: 0.02 },
      explanation: {
        it: 'Ora i logit sono 50 volte i coseni: la loss finale è quasi 0 e per l’immagine di prova mostrata il prompt giusto riceve quasi tutta la probabilità. Sulle coppie di addestramento è un successo; sulle immagini nuove, in questo esempio, l’accuratezza resta alta (sopra l’85 %), con una previsione molto più sicura di sé.',
        en: 'Now the logits are 50 times the cosines: the final loss is almost 0 and for the test image shown the right prompt gets almost all the probability. On the training pairs that is a success; on new images, in this example, the accuracy stays high (above 85 %), with a far more confident prediction.',
      },
      expect: { loss: [0, 0.1], topProb: [0.95, 1], zeroShot: [0.85, 1] },
    },
  ],
};

export const scenarios = [easy, medium, hard] as const;

export const scenarioOrder: readonly ScenarioId[] = ['easy', 'medium', 'hard'];

/** Index of the test image shown at the start of the CLIP scenario. */
export const DEFAULT_TEST_IMAGE = 1;
