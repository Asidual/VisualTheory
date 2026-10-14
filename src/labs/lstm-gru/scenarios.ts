import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { BETA_RANGE, RNN_W_RANGE, T_RANGE, makeSeq, type CellKind, type Mark, type Outcome, type Params } from './model';

export type LgParams = Params;

export interface LgPrompt extends GuidedPromptData<LgParams> {
  /** What running the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    outcome: Outcome;
    /** Sign of the final output h_T (a GRU that forgets still outputs noise, so this is only set when it is meaningful). */
    outputSign?: 1 | -1;
    /** The plain RNN's sensitivity at the last step is below this. */
    rnnEndBelow?: number;
    /** The selected cell's sensitivity at the last step is above / below this. */
    cellEndAbove?: number;
    cellEndBelow?: number;
    /** The selected cell's output is at least this far from zero (in absolute value). */
    outputAbove?: number;
  };
}

export type LgScenario = ScenarioData<LgParams, LgPrompt>;

export { BETA_RANGE, RNN_W_RANGE, T_RANGE };

const flagFirst = (T: number, mark: Mark = 1): Mark[] => makeSeq(T, { 0: mark });
const base = (cell: CellKind, beta: number, T: number, rnnW = 0.9): LgParams => ({ cell, beta, rnnW, seq: flagFirst(T) });

export const scenarios: LgScenario[] = [
  {
    id: 'easy',
    title: { it: 'La corsia della memoria', en: 'The memory lane' },
    description: {
      it: 'Al passo 1 arriva un flag (+1), poi sette passi di rumore, e al passo 8 si chiede che cosa resta. Con la valvola di oblio quasi aperta (fₜ ≈ 1) la riga dello stato di cella cₜ porta il flag fino in fondo.',
      en: 'A flag (+1) arrives at step 1, then seven noise steps, and at step 8 the cell is asked what is left. With the forget valve almost fully open (fₜ ≈ 1), the cell-state line cₜ carries the flag all the way.',
    },
    params: base('lstm', 6, 8),
    prompts: [
      {
        text: {
          it: 'Cambia il flag del passo 1 in −1 (tocca il passo 1 della sequenza, una volta).',
          en: 'Change the flag of step 1 to −1 (tap step 1 of the sequence once).',
        },
        apply: { seq: flagFirst(8, -1) },
        explanation: {
          it: 'La cella ricorda anche il segno: cₜ resta intorno a −0.95 e l’uscita finale è circa −0.74. Il rumore dei passi 2–8 entra solo per qualche millesimo alla volta, perché la valvola d’ingresso è quasi chiusa (iₜ ≈ 0.0025).',
          en: 'The cell remembers the sign too: cₜ stays around −0.95 and the final output is about −0.74. The noise of steps 2–8 gets in only a few thousandths at a time, because the input valve is almost closed (iₜ ≈ 0.0025).',
        },
        expect: { outcome: 'remembered', outputSign: -1 },
      },
      {
        text: {
          it: 'Passa da LSTM a GRU: il flag arriva in fondo anche così?',
          en: 'Switch from LSTM to GRU: does the flag still make it to the end?',
        },
        apply: { cell: 'gru' },
        explanation: {
          it: 'Sì. Il GRU ha un solo stato hₜ e una sola valvola che decide quanto tenere (1 − zₜ ≈ 0.9975) e quanto scrivere (zₜ ≈ 0.0025). Non ha una porta d’uscita, quindi hₜ è visibile a ogni passo.',
          en: 'Yes. The GRU has a single state hₜ and one valve that decides how much to keep (1 − zₜ ≈ 0.9975) and how much to write (zₜ ≈ 0.0025). It has no output gate, so hₜ is visible at every step.',
        },
        expect: { outcome: 'remembered', outputSign: 1 },
      },
      {
        text: {
          it: 'Aggiungi un secondo flag, −1, al passo 5 (tocca il passo 5 due volte).',
          en: 'Add a second flag, −1, at step 5 (tap step 5 twice).',
        },
        apply: { seq: makeSeq(8, { 0: 1, 4: -1 }) },
        explanation: {
          it: 'Vince l’ultimo flag. Sul passo 5 la valvola di oblio si stringe (fₜ ≈ 0.12) e quella d’ingresso si apre: la cella sovrascrive il +1 con il −1. Il grafico sotto mostra che ∂cₜ/∂c₁ cade a circa 0.12: il primo flag non conta più.',
          en: 'The last flag wins. At step 5 the forget valve narrows (fₜ ≈ 0.12) and the input valve opens: the cell overwrites the +1 with the −1. The chart below shows ∂cₜ/∂c₁ dropping to about 0.12: the first flag no longer matters.',
        },
        expect: { outcome: 'remembered', outputSign: -1, cellEndBelow: 0.2 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Chiudi la valvola dell’oblio', en: 'Close the forget valve' },
    description: {
      it: 'Stessa sequenza di otto passi, ma ora la valvola di oblio è nelle tue mani: il bias β la apre (β grande) o la chiude (β piccolo). Se si chiude, a ogni passo la cella cancella un po’ di memoria.',
      en: 'The same eight-step sequence, but now the forget valve is in your hands: the bias β opens it (large β) or closes it (small β). When it closes, the cell erases some memory at every step.',
    },
    params: base('lstm', 4, 8),
    prompts: [
      {
        text: { it: 'Porta β a 2.', en: 'Set β to 2.' },
        apply: { beta: 2 },
        explanation: {
          it: 'fₜ = σ(2) ≈ 0.88: a ogni passo si perde il 12% e dopo sette passi resta 0.88⁷ ≈ 0.41 del valore scritto. L’uscita scende a circa 0.38: il flag è ancora leggibile, ma sbiadito.',
          en: 'fₜ = σ(2) ≈ 0.88: 12% is lost at every step, and after seven steps 0.88⁷ ≈ 0.41 of the written value is left. The output drops to about 0.38: the flag is still readable, but faded.',
        },
        expect: { outcome: 'fading', outputSign: 1 },
      },
      {
        text: { it: 'Porta β a −2.', en: 'Set β to −2.' },
        apply: { beta: -2 },
        explanation: {
          it: 'fₜ = σ(−2) ≈ 0.12: la cella cancella quasi tutto a ogni passo e dopo sette passi resta 0.12⁷ ≈ 3·10⁻⁷. L’uscita è praticamente 0 e non dipende più dal flag: la memoria è stata cancellata.',
          en: 'fₜ = σ(−2) ≈ 0.12: the cell erases almost everything at each step, and after seven steps 0.12⁷ ≈ 3·10⁻⁷ is left. The output is practically 0 and no longer depends on the flag: the memory has been erased.',
        },
        expect: { outcome: 'forgotten', cellEndBelow: 1e-4 },
      },
      {
        text: {
          it: 'Con β = −2 passa a GRU: l’uscita è zero come nell’LSTM?',
          en: 'With β = −2 switch to GRU: is the output zero, as in the LSTM?',
        },
        apply: { beta: -2, cell: 'gru' },
        explanation: {
          it: 'No: nel GRU la stessa valvola decide quanto tenere (1 − zₜ) e quanto scrivere (zₜ). Se la memoria si chiude, la porta del nuovo si apre e hₜ segue il rumore recente (qui circa 0.41). L’uscita non è zero, ma non dipende più dal flag: il flag è comunque dimenticato.',
          en: 'No: in the GRU the same valve decides how much to keep (1 − zₜ) and how much to write (zₜ). When memory closes, the door for new input opens and hₜ follows the recent noise (here about 0.41). The output is not zero, but it no longer depends on the flag: the flag is forgotten all the same.',
        },
        expect: { outcome: 'forgotten', outputAbove: 0.2 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Una sequenza lunga', en: 'A long sequence' },
    description: {
      it: 'Trenta passi: il flag è al passo 1 e la richiesta al passo 30. Il grafico in basso mette a confronto quanto del primo stato arriva alla fine in un RNN semplice, in un LSTM e in un GRU: è il problema dei gradienti che svaniscono (lezione 2.8) nelle reti ricorrenti.',
      en: 'Thirty steps: the flag is at step 1 and the report at step 30. The chart below compares how much of the first state reaches the end in a plain RNN, an LSTM and a GRU: it is the vanishing-gradient problem (lesson 2.8) in recurrent networks.',
    },
    params: base('lstm', 6, 30),
    prompts: [
      {
        text: {
          it: 'Guarda il grafico di sensibilità con β = 6 e il RNN con w = 0.9.',
          en: 'Look at the sensitivity chart with β = 6 and the RNN with w = 0.9.',
        },
        apply: { beta: 6, rnnW: 0.9 },
        explanation: {
          it: 'Dopo 29 passi l’LSTM conserva circa il 93% del primo stato (0.9975²⁹), il RNN circa 3·10⁻¹². Il flag arriva alla fine soltanto attraverso la corsia additiva di cₜ.',
          en: 'After 29 steps the LSTM keeps about 93% of the first state (0.9975²⁹), the RNN about 3·10⁻¹². The flag reaches the end only through the additive lane of cₜ.',
        },
        expect: { outcome: 'remembered', outputSign: 1, cellEndAbove: 0.9, rnnEndBelow: 1e-10 },
      },
      {
        text: {
          it: 'Dai al RNN un peso ricorrente più grande: w = 1.5.',
          en: 'Give the RNN a larger recurrent weight: w = 1.5.',
        },
        apply: { rnnW: 1.5 },
        explanation: {
          it: 'Il RNN sale a circa 10⁻⁶: meglio, ma ancora un milionesimo. Un w più grande spinge tanh nella saturazione, dove 1 − hₜ² è piccolo, e il prodotto continua a svanire. L’LSTM non ne risente.',
          en: 'The RNN rises to about 10⁻⁶: better, but still one millionth. A larger w pushes tanh into saturation, where 1 − hₜ² is small, and the product keeps vanishing. The LSTM is unaffected.',
        },
        expect: { outcome: 'remembered', outputSign: 1, cellEndAbove: 0.9, rnnEndBelow: 1e-5 },
      },
      {
        text: { it: 'Abbassa β a 3.', en: 'Lower β to 3.' },
        apply: { beta: 3 },
        explanation: {
          it: 'fₜ = σ(3) ≈ 0.9526: sembra vicino a 1, ma 0.9526²⁹ ≈ 0.24. Anche l’LSTM dimentica se la valvola non è quasi del tutto aperta: l’uscita scende a circa 0.23 e lo stato appare sbiadito.',
          en: 'fₜ = σ(3) ≈ 0.9526: it looks close to 1, but 0.9526²⁹ ≈ 0.24. The LSTM forgets too if the valve is not almost fully open: the output drops to about 0.23 and the state looks faded.',
        },
        expect: { outcome: 'fading', outputSign: 1, cellEndBelow: 0.3 },
      },
      {
        text: { it: 'Abbassa β a 1.', en: 'Lower β to 1.' },
        apply: { beta: 1 },
        explanation: {
          it: 'fₜ = σ(1) ≈ 0.73 e 0.73²⁹ ≈ 10⁻⁴: su una sequenza lunga basta una valvola mezza chiusa per cancellare tutto. L’LSTM funziona perché *può* tenere fₜ vicino a 1, non perché lo fa sempre.',
          en: 'fₜ = σ(1) ≈ 0.73 and 0.73²⁹ ≈ 10⁻⁴: on a long sequence a half-closed valve is enough to wipe everything out. The LSTM works because it *can* keep fₜ close to 1, not because it always does.',
        },
        expect: { outcome: 'forgotten', cellEndBelow: 1e-3 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): LgScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
