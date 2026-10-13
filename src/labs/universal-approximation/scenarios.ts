import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { DEFAULT_POINTS, M_MAX, M_MIN, type Outcome, type TargetId } from './model';

export interface UaParams {
  target: TargetId;
  /** Number of hidden ReLU neurons. */
  m: number;
  showPieces: boolean;
  /** Control points of the "your curve" target. */
  points: number[];
}

export interface UaPrompt extends GuidedPromptData<UaParams> {
  /** What running the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    outcome: Outcome;
    maxError?: readonly [number, number];
    mseBelow?: number;
    /** Output weights v_j the fit must find. */
    weights?: readonly number[];
    maxWeightAbove?: number;
  };
}

export type UaScenario = ScenarioData<UaParams, UaPrompt>;

export const M_RANGE = { min: M_MIN, max: M_MAX } as const;

const base = { showPieces: false, points: [...DEFAULT_POINTS] };

export const scenarios: UaScenario[] = [
  {
    id: 'easy',
    title: { it: 'Il triangolo', en: 'The triangle' },
    description: {
      it: 'Un triangolo con vertici in x = −1, 0 e 1 (alto 1 in x = 0, zero fuori da [−1, 1]). Ha tre pieghe, e ogni neurone ReLU ne porta una: con le pieghe nei posti giusti bastano tre neuroni.',
      en: 'A triangle with corners at x = −1, 0 and 1 (height 1 at x = 0, zero outside [−1, 1]). It has three kinks and each ReLU neuron brings one: with the kinks in the right places, three neurons are enough.',
    },
    params: { ...base, target: 'triangle', m: 1, showPieces: true },
    prompts: [
      {
        text: {
          it: 'Porta i neuroni a 3 e guarda i pezzi tratteggiati.',
          en: 'Set the neurons to 3 and look at the dashed pieces.',
        },
        apply: { m: 3 },
        explanation: {
          it: 'Le tre pieghe cadono proprio in −1, 0 e 1, e i minimi quadrati trovano i pesi 1, −2 e 1: la rete è ReLU(x + 1) − 2 ReLU(x) + ReLU(x − 1) e coincide con il triangolo (errore zero, a meno degli arrotondamenti).',
          en: 'The three kinks fall exactly at −1, 0 and 1, and least squares finds the weights 1, −2 and 1: the network is ReLU(x + 1) − 2 ReLU(x) + ReLU(x − 1) and it equals the triangle (zero error, up to rounding).',
        },
        expect: { outcome: 'exact', weights: [1, -2, 1] },
      },
      {
        text: {
          it: 'Ora prova con 4 neuroni: un neurone in più, quindi andrà meglio?',
          en: 'Now try 4 neurons: one more neuron, so it should do better?',
        },
        apply: { m: 4 },
        explanation: {
          it: 'No: l’errore massimo sale a circa 0.30. Con 4 neuroni le pieghe stanno in −1.2, −0.4, 0.4 e 1.2 e nessuna cade in −1, 0 o 1. Contano i posti delle pieghe, non solo quante sono.',
          en: 'No: the maximum error jumps to about 0.30. With 4 neurons the kinks sit at −1.2, −0.4, 0.4 and 1.2, and none falls on −1, 0 or 1. What counts is where the kinks are, not just how many.',
        },
        expect: { outcome: 'rough', maxError: [0.29, 0.32] },
      },
      {
        text: {
          it: 'Prova con 7 neuroni.',
          en: 'Try 7 neurons.',
        },
        apply: { m: 7 },
        explanation: {
          it: 'Con 7 neuroni le pieghe stanno ogni 0.5 e includono −1, 0 e 1: la rete torna esatta. I pesi dei quattro neuroni in più vengono messi a zero dai minimi quadrati.',
          en: 'With 7 neurons the kinks are 0.5 apart and include −1, 0 and 1: the network is exact again. Least squares sets the weights of the four extra neurons to zero.',
        },
        expect: { outcome: 'exact', weights: [0, 1, 0, -2, 0, 1, 0] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'L’onda', en: 'The wave' },
    description: {
      it: 'Un’onda sinusoidale, una sola oscillazione sull’intero intervallo. Nessuna rete ReLU la riproduce esattamente (ha pezzi dritti, l’onda è curva), ma l’errore scende man mano che aggiungi neuroni.',
      en: 'A sine wave, one full oscillation over the whole interval. No ReLU network reproduces it exactly (the network has straight pieces, the wave is curved), but the error drops as you add neurons.',
    },
    params: { ...base, target: 'sine', m: 3 },
    prompts: [
      {
        text: { it: 'Metti 6 neuroni.', en: 'Set 6 neurons.' },
        apply: { m: 6 },
        explanation: {
          it: 'Sette tratti dritti già ricordano l’onda, ma l’errore massimo è ancora circa 0.20, un decimo dell’altezza totale (che va da −1 a 1).',
          en: 'Seven straight pieces already resemble the wave, but the maximum error is still about 0.20, a tenth of the total height (which goes from −1 to 1).',
        },
        expect: { outcome: 'rough', maxError: [0.19, 0.21] },
      },
      {
        text: { it: 'Raddoppia: 12 neuroni.', en: 'Double it: 12 neurons.' },
        apply: { m: 12 },
        explanation: {
          it: 'L’errore massimo passa da 0.198 a 0.062: diviso per circa 3.2. Raddoppiare i neuroni dimezza la larghezza dei tratti, e per una curva liscia l’errore di un tratto dritto cresce con il quadrato della larghezza.',
          en: 'The maximum error goes from 0.198 to 0.062: divided by about 3.2. Doubling the neurons halves the width of the pieces, and for a smooth curve the error of a straight piece grows with the square of its width.',
        },
        expect: { outcome: 'close', maxError: [0.06, 0.065] },
      },
      {
        text: { it: 'Raddoppia ancora: 24 neuroni.', en: 'Double again: 24 neurons.' },
        apply: { m: 24 },
        explanation: {
          it: 'L’errore massimo scende a 0.018 (diviso per circa 3.5) e il grafico dell’errore mostra una discesa regolare: con abbastanza neuroni l’errore diventa piccolo quanto vuoi, ma non zero.',
          en: 'The maximum error falls to 0.018 (divided by about 3.5) and the error chart shows a steady decline: with enough neurons the error becomes as small as you like, but never zero.',
        },
        expect: { outcome: 'close', maxError: [0.017, 0.019], mseBelow: 1e-5 },
      },
      {
        text: {
          it: 'Passa a «Mia curva» con 24 neuroni, poi trascina i punti.',
          en: 'Switch to “My curve” with 24 neurons, then drag the points.',
        },
        apply: { target: 'custom', m: 24, showPieces: false, points: [...DEFAULT_POINTS] },
        explanation: {
          it: 'Anche una curva a zig-zag disegnata da te viene approssimata bene: l’errore massimo è circa 0.05. Il teorema vale per qualunque funzione continua, non solo per quelle «belle».',
          en: 'Even a zig-zag curve you draw yourself is approximated well: the maximum error is about 0.05. The theorem holds for any continuous function, not only the “nice” ones.',
        },
        expect: { outcome: 'close', maxError: [0.05, 0.055] },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Il gradino', en: 'The step' },
    description: {
      it: 'Un gradino: 0 a sinistra di x = 0, 1 da x = 0 in poi. Ogni rete ReLU è continua e non può saltare: l’errore quadratico medio scende, ma l’errore massimo vicino al salto non va a zero.',
      en: 'A step: 0 to the left of x = 0, 1 from x = 0 on. Every ReLU network is continuous and cannot jump: the mean squared error shrinks, but the maximum error near the jump does not go to zero.',
    },
    params: { ...base, target: 'step', m: 5 },
    prompts: [
      {
        text: { it: 'Raddoppia i neuroni: 10.', en: 'Double the neurons: 10.' },
        apply: { m: 10 },
        explanation: {
          it: 'L’errore quadratico medio scende da 0.024 a 0.0069, ma l’errore massimo resta circa 0.5, nel punto del salto.',
          en: 'The mean squared error falls from 0.024 to 0.0069, but the maximum error stays at about 0.5, at the jump.',
        },
        expect: { outcome: 'stuck', maxError: [0.5, 0.52], mseBelow: 0.007 },
      },
      {
        text: { it: 'Porta i neuroni al massimo: 40.', en: 'Set the neurons to the maximum: 40.' },
        apply: { m: 40 },
        explanation: {
          it: 'L’errore quadratico medio è circa 13 volte più piccolo di quello con 5 neuroni (0.0019 contro 0.024), ma l’errore massimo non è sceso sotto 0.5: la rete passa da 0 a 1 in una rampa ripida, e nel punto del salto è per forza ad almeno mezzo punto da 0 o da 1. Una funzione continua non può stare vicina sia a 0 sia a 1 nello stesso punto.',
          en: 'The mean squared error is about 13 times smaller than with 5 neurons (0.0019 versus 0.024), but the maximum error has not dropped below 0.5: the network goes from 0 to 1 along a steep ramp, and at the jump it is necessarily at least half a unit away from 0 or from 1. A continuous function cannot be close to both 0 and 1 at the same point.',
        },
        expect: { outcome: 'stuck', maxError: [0.5, 0.55], mseBelow: 0.002 },
      },
      {
        text: {
          it: 'Con 40 neuroni, attiva «Mostra i pezzi» e guarda quanto sono ripidi.',
          en: 'With 40 neurons, switch on “Show the pieces” and see how steep they are.',
        },
        apply: { m: 40, showPieces: true },
        explanation: {
          it: 'Per fare la rampa stretta i pesi crescono: il più grande, in valore assoluto, supera 13 (era sotto 1.2 con 5 neuroni). Più il gradino è ripido, più i pezzi devono compensarsi a vicenda, e la rete stretta diventa difficile da trovare con la discesa del gradiente.',
          en: 'To make the narrow ramp the weights grow: the largest one, in absolute value, exceeds 13 (it was below 1.2 with 5 neurons). The steeper the step, the more the pieces must cancel each other, and the narrow network becomes hard to find by gradient descent.',
        },
        expect: { outcome: 'stuck', maxWeightAbove: 13 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): UaScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
