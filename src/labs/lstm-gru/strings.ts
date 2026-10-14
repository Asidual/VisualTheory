import type { Lang, LangText } from '../../i18n';
import type { Outcome } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // controls
  cellGroup: { it: 'Tipo di cella', en: 'Cell type' },
  cellLstm: { it: 'LSTM', en: 'LSTM' },
  cellGru: { it: 'GRU', en: 'GRU' },
  beta: { it: 'Bias di conservazione β', en: 'Keep bias β' },
  length: { it: 'Lunghezza T', en: 'Length T' },
  rnnW: { it: 'Peso del RNN w', en: 'RNN weight w' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori al passo corrente', en: 'Values at the current step' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  readoutNote: {
    it: 'g: sensibilità |∂s/∂s₁| all’ultimo passo T, con s = c per l’LSTM e s = h per GRU e RNN. Δh: metà dello spostamento dell’uscita se si capovolge l’ultimo flag.',
    en: 'g: sensitivity |∂s/∂s₁| at the last step T, with s = c for the LSTM and s = h for the GRU and the RNN. Δh: half the shift of the output when the last flag is flipped.',
  },
  previewHint: {
    it: 'Cambia β: apre o chiude la valvola di oblio fₜ e la memoria del flag sopravvive o no.',
    en: 'Change β: it opens or closes the forget valve fₜ, and the memory of the flag survives or not.',
  },

  // diagram
  diagramTitle: { it: 'La cella al passo corrente', en: 'The cell at the current step' },
  gateForget: { it: 'oblio', en: 'forget' },
  gateInput: { it: 'ingresso', en: 'input' },
  gateOutput: { it: 'uscita', en: 'output' },
  gateKeep: { it: 'mantieni', en: 'keep' },
  gateUpdate: { it: 'scrivi', en: 'write' },
  gateReset: { it: 'reset', en: 'reset' },
  nodeCandidateC: { it: 'c̃ₜ', en: 'c̃ₜ' },
  nodeCandidateH: { it: 'h̃ₜ', en: 'h̃ₜ' },
  labelCprev: { it: 'cₜ₋₁', en: 'cₜ₋₁' },
  labelC: { it: 'cₜ', en: 'cₜ' },
  labelHprev: { it: 'hₜ₋₁', en: 'hₜ₋₁' },
  labelH: { it: 'hₜ', en: 'hₜ' },
  inputCaption: {
    it: 'Ingresso xₜ = (v, s, a) = ({v}, {s}, {a}): valore, marcatore «è un flag», richiesta «rispondi ora».',
    en: 'Input xₜ = (v, s, a) = ({v}, {s}, {a}): value, marker “this is a flag”, request “answer now”.',
  },
  inputCaptionStart: {
    it: 'Stato iniziale: c₀ = 0 e h₀ = 0. Premi «Un passo» per leggere il primo ingresso.',
    en: 'Initial state: c₀ = 0 and h₀ = 0. Press “One step” to read the first input.',
  },
  diagramAriaLstm: {
    it: 'Cella LSTM al passo {k} di {T}. Valvola di oblio {f}, d’ingresso {i}, d’uscita {o}. Stato di cella {c}, stato nascosto {h}.',
    en: 'LSTM cell at step {k} of {T}. Forget valve {f}, input valve {i}, output valve {o}. Cell state {c}, hidden state {h}.',
  },
  diagramAriaGru: {
    it: 'Cella GRU al passo {k} di {T}. Valvola di aggiornamento {z}, quindi si mantiene {keep}; valvola di reset {r}. Stato nascosto {h}.',
    en: 'GRU cell at step {k} of {T}. Update valve {z}, so {keep} is kept; reset valve {r}. Hidden state {h}.',
  },
  diagramAriaStart: {
    it: 'Cella {cell} prima del primo passo: tutti gli stati valgono 0.',
    en: '{cell} cell before the first step: every state is 0.',
  },

  // sequence
  sequenceTitle: { it: 'Sequenza di ingresso', en: 'Input sequence' },
  sequenceHint: {
    it: 'Tocca un passo per scegliere: rumore, flag +1, flag −1. L’ultimo passo è sempre la richiesta.',
    en: 'Tap a step to choose: noise, flag +1, flag −1. The last step is always the report.',
  },
  markNoise: { it: 'rumore', en: 'noise' },
  markPlus: { it: 'flag +1', en: 'flag +1' },
  markMinus: { it: 'flag −1', en: 'flag −1' },
  markAsk: { it: 'richiesta', en: 'report' },
  stepAria: {
    it: 'Passo {t}: {kind}. Tocca per cambiare.',
    en: 'Step {t}: {kind}. Tap to change.',
  },
  stepAriaLast: { it: 'Passo {t}: richiesta (fisso).', en: 'Step {t}: report (fixed).' },
  sequenceRegion: { it: 'Sequenza di ingresso: un pulsante per passo', en: 'Input sequence: one button per step' },

  // chart
  chartTitle: { it: 'Quanto del primo stato arriva al passo t (scala log)', en: 'How much of the first state reaches step t (log scale)' },
  chartX: { it: 'passo t', en: 'step t' },
  chartY: { it: 'sensibilità |∂sₜ/∂s₁|', en: 'sensitivity |∂sₜ/∂s₁|' },
  seriesRnn: { it: 'RNN (∂hₜ/∂h₁)', en: 'RNN (∂hₜ/∂h₁)' },
  seriesLstm: { it: 'LSTM (∂cₜ/∂c₁)', en: 'LSTM (∂cₜ/∂c₁)' },
  seriesGru: { it: 'GRU (∂hₜ/∂h₁)', en: 'GRU (∂hₜ/∂h₁)' },
  tagRnn: { it: 'RNN', en: 'RNN' },
  tagLstm: { it: 'LSTM', en: 'LSTM' },
  tagGru: { it: 'GRU', en: 'GRU' },
  chartAria: {
    it: 'Grafico a scala logaritmica della sensibilità al primo stato. Al passo {T}: RNN {rnn}, LSTM {lstm}, GRU {gru}.',
    en: 'Log-scale chart of the sensitivity to the first state. At step {T}: RNN {rnn}, LSTM {lstm}, GRU {gru}.',
  },

  // legend
  legendValve: {
    it: 'Valvola: cerchio pieno = aperta (valore 1), anello vuoto = chiusa (valore 0)',
    en: 'Valve: filled circle = open (value 1), empty ring = closed (value 0)',
  },
  legendPipe: { it: 'Spessore del tubo = valore trasportato (in modulo)', en: 'Pipe thickness = value carried (absolute value)' },
  legendRnn: { it: 'RNN semplice', en: 'Plain RNN' },
  legendLstm: { it: 'LSTM (stato di cella cₜ)', en: 'LSTM (cell state cₜ)' },
  legendGru: { it: 'GRU (stato hₜ)', en: 'GRU (state hₜ)' },
  howToRead: {
    it: 'Il diagramma mostra una cella a un’unità al passo scelto. Le linee orizzontali portano la memoria da un passo al successivo (sopra cₜ nell’LSTM, hₜ nel GRU; sotto l’uscita hₜ dell’LSTM); ogni valvola è un numero tra 0 e 1 che moltiplica ciò che le passa attraverso. Nel grafico in basso ogni linea dice quanto cambierebbe lo stato al passo t se cambiasse lo stato del passo 1 (derivata, scala logaritmica): una linea che resta vicina a 10⁰ conserva la memoria, una che scende l’ha persa. LSTM e GRU quasi si sovrappongono se β è uguale.',
    en: 'The diagram shows a one-unit cell at the chosen step. Horizontal lines carry memory from one step to the next (cₜ on top for the LSTM, hₜ for the GRU; the LSTM output hₜ below); each valve is a number between 0 and 1 that multiplies whatever flows through it. In the chart at the bottom each line says how much the state at step t would change if the state at step 1 changed (a derivative, log scale): a line that stays near 10⁰ keeps the memory, one that falls has lost it. The LSTM and GRU lines almost overlap when β is the same.',
  },

  // status
  outcome: {
    remembered: {
      label: { it: 'Ricordato', en: 'Remembered' },
      hint: {
        it: 'Capovolgere il flag sposta l’uscita di {d}: l’informazione ha attraversato {n} passi. Uscita finale {out}.',
        en: 'Flipping the flag moves the output by {d}: the information crossed {n} steps. Final output {out}.',
      },
    },
    fading: {
      label: { it: 'Sta svanendo', en: 'Fading' },
      hint: {
        it: 'Capovolgere il flag sposta l’uscita di soli {d}: dopo {n} passi la memoria è sbiadita. Uscita finale {out}.',
        en: 'Flipping the flag moves the output by only {d}: after {n} steps the memory has faded. Final output {out}.',
      },
    },
    forgotten: {
      label: { it: 'Dimenticato', en: 'Forgotten' },
      hint: {
        it: 'Capovolgere il flag sposta l’uscita di {d}, cioè quasi nulla: la memoria è cancellata. L’uscita finale {out} dipende solo dal rumore recente.',
        en: 'Flipping the flag moves the output by {d}, practically nothing: the memory is erased. The final output {out} depends only on recent noise.',
      },
    },
    noflag: {
      label: { it: 'Nessun flag', en: 'No flag' },
      hint: {
        it: 'La sequenza non contiene flag, quindi non c’è nulla da ricordare. Tocca un passo per aggiungerne uno. Uscita finale {out}.',
        en: 'The sequence has no flag, so there is nothing to remember. Tap a step to add one. Final output {out}.',
      },
    },
  } satisfies Record<Outcome, { label: LangText; hint: LangText }>,
} as const;
