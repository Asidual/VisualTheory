import type { Lang } from '../../i18n';
import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { normalize, resize, type Regime, type Unit, type Which } from './model';

export interface PiParams {
  /** The true distribution P. */
  p: number[];
  /** The model Q (same length as P). */
  q: number[];
  unit: Unit;
  /** Which distribution the sliders edit. */
  editing: Which;
}

/** A number, or 'infinite' for a quantity that must be ∞. */
export type Expected = number | 'infinite';

export interface PiExpect {
  regime: Regime;
  /** Values in the unit of the prompt (bits unless the prompt switches to nats). Checked to 2 decimals. */
  entropy?: Expected;
  cross?: Expected;
  kl?: Expected;
  klReverse?: Expected;
}

export interface PiPrompt extends GuidedPromptData<PiParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: PiExpect;
}

export type PiScenario = ScenarioData<PiParams, PiPrompt>;

/** Merges a prompt over the scenario parameters and makes sure both distributions are valid and of equal length. */
export function resolveParams(base: PiParams, apply: Partial<PiParams> = {}): PiParams {
  const merged = { ...base, ...apply };
  const p = normalize(merged.p);
  const q = normalize(merged.q.length === p.length ? merged.q : resize(merged.q, p.length));
  return { p, q, unit: merged.unit, editing: merged.editing };
}

const uniform6 = Array.from({ length: 6 }, () => 1 / 6);
const loaded6 = [0.5, 0.1, 0.1, 0.1, 0.1, 0.1];
const peaked6 = [0.7, 0.06, 0.06, 0.06, 0.06, 0.06];
const dyadic4 = [0.5, 0.25, 0.125, 0.125];

export const scenarios: PiScenario[] = [
  {
    id: 'easy',
    title: { it: 'La moneta truccata', en: 'The biased coin' },
    description: {
      it: 'Una moneta che dà testa con probabilità p. P è la moneta vera, Q è un modello che la crede equa. Muovi P(Testa): l’entropia H(P) misura quanto la moneta è imprevedibile ed è massima, 1 bit, quando la moneta è equa.',
      en: 'A coin that lands heads with probability p. P is the real coin, Q is a model that believes it is fair. Move P(Heads): the entropy H(P) measures how unpredictable the coin is, and it is largest, 1 bit, when the coin is fair.',
    },
    params: { p: [0.9, 0.1], q: [0.5, 0.5], unit: 'bit', editing: 'p' },
    prompts: [
      {
        text: {
          it: 'Rendi la moneta equa: P(Testa) = 0.5.',
          en: 'Make the coin fair: P(Heads) = 0.5.',
        },
        apply: { p: [0.5, 0.5] },
        explanation: {
          it: 'L’entropia vale 1 bit, il massimo con due esiti: non hai nessun indizio su cosa uscirà. Qui Q coincide con P, quindi la cross-entropy è uguale all’entropia e la KL è 0.',
          en: 'The entropy is 1 bit, the largest possible with two outcomes: you have no clue about what will come up. Here Q equals P, so the cross-entropy equals the entropy and the KL is 0.',
        },
        expect: { regime: 'matched', entropy: 1, cross: 1, kl: 0 },
      },
      {
        text: {
          it: 'Rendi la moneta quasi certa: P(Testa) = 0.99.',
          en: 'Make the coin almost certain: P(Heads) = 0.99.',
        },
        apply: { p: [0.99, 0.01] },
        explanation: {
          it: 'L’entropia crolla a 0.081 bit: esce quasi sempre testa, quindi quasi mai ti sorprendi. Il modello Q crede ancora a una moneta equa e paga 1 bit a lancio invece di 0.081: i 0.919 bit di differenza sono la KL, lo spreco di un modello sbagliato.',
          en: 'The entropy collapses to 0.081 bits: it almost always lands heads, so you are almost never surprised. The model Q still believes in a fair coin and pays 1 bit per toss instead of 0.081: the 0.919 bits of difference are the KL, the waste of a wrong model.',
        },
        expect: { regime: 'far', entropy: 0.081, cross: 1, kl: 0.919 },
      },
      {
        text: {
          it: 'Dai al modello la stessa polarizzazione della moneta: Q = (0.9, 0.1).',
          en: 'Give the model the same bias as the coin: Q = (0.9, 0.1).',
        },
        apply: { q: [0.9, 0.1] },
        explanation: {
          it: 'La KL va a 0 e la cross-entropy scende a 0.469 bit, cioè esattamente all’entropia. Nel grafico a curve il punto di Q si posa sul fondo della curva arancione, che tocca la curva dell’entropia: più in basso di H(P) non si può andare.',
          en: 'The KL drops to 0 and the cross-entropy falls to 0.469 bits, exactly the entropy. In the curve chart the Q dot sits at the bottom of the orange curve, which touches the entropy curve: you cannot go below H(P).',
        },
        expect: { regime: 'matched', entropy: 0.469, cross: 0.469, kl: 0 },
      },
      {
        text: {
          it: 'Passa dai bit ai nat, con la moneta equa.',
          en: 'Switch from bits to nats, with the fair coin.',
        },
        apply: { p: [0.5, 0.5], unit: 'nat' },
        explanation: {
          it: 'Stessa moneta, altro logaritmo: l’entropia è ln 2 ≈ 0.693 nat invece di 1 bit. Un nat vale 1/ln 2 ≈ 1.443 bit. La lezione sulle funzioni di perdita usa i nat, perché i framework usano il logaritmo naturale.',
          en: 'Same coin, different logarithm: the entropy is ln 2 ≈ 0.693 nats instead of 1 bit. One nat is 1/ln 2 ≈ 1.443 bits. The lesson on loss functions uses nats, because frameworks use the natural logarithm.',
        },
        expect: { regime: 'matched', entropy: 0.693, cross: 0.693, kl: 0 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Il dado', en: 'The die' },
    description: {
      it: 'Un dado a sei facce. P è il dado vero (all’inizio equo), Q è un modello che lo crede truccato sulla faccia 1. Un dado equo ha l’entropia massima, log₂ 6 ≈ 2.585 bit; più concentri la probabilità, più l’entropia scende.',
      en: 'A six-sided die. P is the real die (fair at the start), Q is a model that believes it is loaded on face 1. A fair die has the largest entropy, log₂ 6 ≈ 2.585 bits; the more you concentrate the probability, the lower the entropy.',
    },
    params: { p: uniform6, q: loaded6, unit: 'bit', editing: 'p' },
    prompts: [
      {
        text: {
          it: 'Concentra P sulla faccia 1: P(1) = 0.70.',
          en: 'Concentrate P on face 1: P(1) = 0.70.',
        },
        apply: { p: peaked6 },
        explanation: {
          it: 'L’entropia scende da 2.585 a 1.578 bit: il dado è diventato più prevedibile. Le altre cinque facce si dividono il 30% rimasto, 0.06 ciascuna. La cross-entropy resta sopra l’entropia (1.697 contro 1.578): la differenza, 0.119 bit, è la KL.',
          en: 'The entropy falls from 2.585 to 1.578 bits: the die has become more predictable. The other five faces share the remaining 30%, 0.06 each. The cross-entropy stays above the entropy (1.697 against 1.578): the difference, 0.119 bits, is the KL.',
        },
        expect: { regime: 'close', entropy: 1.578, cross: 1.697, kl: 0.119, klReverse: 0.126 },
      },
      {
        text: {
          it: 'Lascia solo due facce possibili: P(1) = P(6) = 0.5, le altre 0.',
          en: 'Leave only two possible faces: P(1) = P(6) = 0.5, the others 0.',
        },
        apply: { p: [0.5, 0, 0, 0, 0, 0.5] },
        explanation: {
          it: 'Con due sole facce possibili l’entropia è 1 bit, come una moneta equa: le facce impossibili non contano (0 · log 0 = 0). Q però dà 0.1 a facce che non escono mai e spreca bit: la KL vale 1.161 bit. Guarda anche D_KL(Q‖P): è ∞, perché Q considera possibili esiti che per P sono impossibili.',
          en: 'With only two possible faces the entropy is 1 bit, like a fair coin: impossible faces do not count (0 · log 0 = 0). But Q gives 0.1 to faces that never come up and wastes bits: the KL is 1.161 bits. Look at D_KL(Q‖P) too: it is ∞, because Q treats as possible outcomes that P says are impossible.',
        },
        expect: { regime: 'far', entropy: 1, cross: 2.161, kl: 1.161, klReverse: 'infinite' },
      },
      {
        text: {
          it: 'Dai a Q la stessa forma di P concentrata: P(1) = Q(1) = 0.70.',
          en: 'Give Q the same peaked shape as P: P(1) = Q(1) = 0.70.',
        },
        apply: { p: peaked6, q: peaked6 },
        explanation: {
          it: 'Quando Q = P la KL vale 0 e la cross-entropy è uguale all’entropia: 1.578 bit. La concentrazione di P rende il dado prevedibile, ma solo un modello che la conosce ne approfitta.',
          en: 'When Q = P the KL is 0 and the cross-entropy equals the entropy: 1.578 bits. The concentration of P makes the die predictable, but only a model that knows about it takes advantage of it.',
        },
        expect: { regime: 'matched', entropy: 1.578, cross: 1.578, kl: 0 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Modello contro verità', en: 'Model versus truth' },
    description: {
      it: 'Quattro esiti A–D. P è la verità, Q è il modello che stai addestrando e la cross-entropy H(P, Q) è la loss. Muovi gli slider di Q: H(P, Q) = H(P) + KL, e H(P) = 1.75 bit non dipende dal modello, quindi la loss non scende sotto 1.75.',
      en: 'Four outcomes A–D. P is the truth, Q is the model you are training and the cross-entropy H(P, Q) is the loss. Move the Q sliders: H(P, Q) = H(P) + KL, and H(P) = 1.75 bits does not depend on the model, so the loss never goes below 1.75.',
    },
    params: { p: dyadic4, q: [0.4, 0.3, 0.2, 0.1], unit: 'bit', editing: 'q' },
    prompts: [
      {
        text: {
          it: 'Metti Q uguale a P: Q = (0.5, 0.25, 0.125, 0.125).',
          en: 'Set Q equal to P: Q = (0.5, 0.25, 0.125, 0.125).',
        },
        apply: { q: dyadic4 },
        explanation: {
          it: 'La KL va a 0 e la cross-entropy tocca il suo minimo, l’entropia H(P) = 1.75 bit. Nessun modello può fare meglio: quei 1.75 bit sono l’incertezza vera dei dati, non un difetto del modello.',
          en: 'The KL goes to 0 and the cross-entropy reaches its minimum, the entropy H(P) = 1.75 bits. No model can do better: those 1.75 bits are the real uncertainty of the data, not a defect of the model.',
        },
        expect: { regime: 'matched', entropy: 1.75, cross: 1.75, kl: 0 },
      },
      {
        text: {
          it: 'Prova un modello troppo sicuro di A: Q = (0.94, 0.02, 0.02, 0.02).',
          en: 'Try a model that is too sure of A: Q = (0.94, 0.02, 0.02, 0.02).',
        },
        apply: { q: [0.94, 0.02, 0.02, 0.02] },
        explanation: {
          it: 'D_KL(P‖Q) = 1.117 bit ma D_KL(Q‖P) = 0.678 bit: la KL non è simmetrica, quindi non è una distanza. La loss usa D_KL(P‖Q) e punisce forte un Q che dà poca probabilità a esiti che P produce spesso (B, C e D valgono insieme il 50%).',
          en: 'D_KL(P‖Q) = 1.117 bits but D_KL(Q‖P) = 0.678 bits: the KL is not symmetric, so it is not a distance. The loss uses D_KL(P‖Q) and punishes hard a Q that gives little probability to outcomes P often produces (B, C and D together make up 50%).',
        },
        expect: { regime: 'far', entropy: 1.75, cross: 2.867, kl: 1.117, klReverse: 0.678 },
      },
      {
        text: {
          it: 'Escludi l’esito D dal modello: Q = (1/3, 1/3, 1/3, 0).',
          en: 'Exclude outcome D from the model: Q = (1/3, 1/3, 1/3, 0).',
        },
        apply: { q: [1 / 3, 1 / 3, 1 / 3, 0] },
        explanation: {
          it: 'Q dichiara impossibile un esito che P produce il 12.5% delle volte: la sorpresa è infinita, quindi H(P, Q) = ∞ e D_KL(P‖Q) = ∞. Il laboratorio lo mostra come ∞ senza errori. All’inverso D_KL(Q‖P) = 0.415 bit è finita: un’altra faccia dell’asimmetria.',
          en: 'Q declares impossible an outcome that P produces 12.5% of the time: the surprise is infinite, so H(P, Q) = ∞ and D_KL(P‖Q) = ∞. The lab shows it as ∞ with no errors. In the other direction D_KL(Q‖P) = 0.415 bits is finite: another face of the asymmetry.',
        },
        expect: { regime: 'impossible', entropy: 1.75, cross: 'infinite', kl: 'infinite', klReverse: 0.415 },
      },
      {
        text: {
          it: 'Ripara dando a D una piccola probabilità: Q = (0.33, 0.33, 0.33, 0.01).',
          en: 'Fix it by giving D a small probability: Q = (0.33, 0.33, 0.33, 0.01).',
        },
        apply: { q: [0.33, 0.33, 0.33, 0.01] },
        explanation: {
          it: 'Con Q(D) = 0.01 la sorpresa di D è log₂ 100 ≈ 6.64 bit: finita. La cross-entropy torna a 2.23 bit e la KL a 0.48 bit. È il motivo per cui nel codice si somma un piccolo ε dentro il logaritmo, o si lavora con i logit.',
          en: 'With Q(D) = 0.01 the surprise of D is log₂ 100 ≈ 6.64 bits: finite. The cross-entropy comes back to 2.23 bits and the KL to 0.48 bits. This is why code adds a small ε inside the logarithm, or works with logits.',
        },
        expect: { regime: 'far', entropy: 1.75, cross: 2.23, kl: 0.48, klReverse: 0.36 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): PiScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}

const coinNames: Record<Lang, [string, string]> = { it: ['Testa', 'Croce'], en: ['Heads', 'Tails'] };

/** Names of the outcomes: heads/tails for the coin, numbers for the die, letters A–F for the abstract case. */
export function outcomeLabels(id: ScenarioId, n: number, lang: Lang): string[] {
  if (id === 'easy' && n === 2) return [...coinNames[lang]];
  if (id === 'hard') return Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
  return Array.from({ length: n }, (_, i) => String(i + 1));
}
