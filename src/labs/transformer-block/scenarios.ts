import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { PRESETS, type CountParams } from './count';
import { DEFAULT_TOKENS, N_BLOCKS, stagesFor, type EditStatus } from './model';

export interface TbParams {
  /** The sentence: one vocabulary id per position (5 positions). */
  tokens: number[];
  /** The token whose vectors are shown (and the one the edit buttons replace). */
  selected: number;
  /** Index of the stage shown in the diagram and in the bar chart. */
  stage: number;
  /** Causal mask on (decoder) or off (every token sees every token). */
  masked: boolean;
  /** Block (1-based) and head (0-based) shown in the attention matrix. */
  block: number;
  head: number;
  /** The parameter-counting panel. */
  count: CountParams;
}

/** What a guided prompt must produce; checked by scenarios.test.ts. */
export type TbExpect =
  | { kind: 'stage'; norm: number; mean?: number; std?: number; stream?: number; added?: number }
  | { kind: 'edit'; status: EditStatus; identical: number; changed: number }
  | { kind: 'count'; block?: number; mlpShare?: number; embedShare?: number; total?: number };

export interface TbPrompt extends GuidedPromptData<TbParams> {
  expect: TbExpect;
}

export type TbScenario = ScenarioData<TbParams, TbPrompt>;

export const BASE_PARAMS: TbParams = {
  tokens: [...DEFAULT_TOKENS],
  selected: 1,
  stage: 0,
  masked: true,
  block: 1,
  head: 0,
  count: PRESETS.toy,
};

/** Index of the first stage of the given kind in block `block` (1-based; the kinds outside blocks ignore it). */
export function stageIndex(kind: ReturnType<typeof stagesFor>[number]['kind'], block = 1): number {
  const index = stagesFor(N_BLOCKS).findIndex((s) => s.kind === kind && (s.block === block || s.block === 0));
  if (index < 0) throw new Error(`Unknown stage ${kind}`);
  return index;
}

/** Keeps the attention view on the block of the stage that was just selected. */
export function withStage(params: TbParams, stage: number): TbParams {
  const block = stagesFor(N_BLOCKS)[stage]?.block ?? 0;
  return { ...params, stage, block: block > 0 ? block : params.block };
}

/** Merges a prompt over the base parameters of its scenario (the same rule the lab applies). */
export function applyPrompt(base: TbParams, apply: Partial<TbParams>): TbParams {
  const merged = { ...base, ...apply };
  return apply.stage === undefined ? merged : withStage(merged, apply.stage);
}

const GATTO = 1;
const CANE = 2;
const ACQUA = 6;
const LAST = DEFAULT_TOKENS.length - 1;

export const scenarios: TbScenario[] = [
  {
    id: 'easy',
    title: { it: 'Un token attraverso il blocco', en: 'One token through the block' },
    description: {
      it: 'Segui un solo token, «gatto», lungo gli stadi del blocco. Il flusso residuo è la linea verticale: ogni sottostrato ne legge una copia normalizzata e vi somma il proprio risultato. I pesi sono casuali: conta il percorso dei dati, non il significato.',
      en: 'Follow a single token, “cat”, through the stages of the block. The residual stream is the vertical line: each sublayer reads a normalized copy of it and adds its own result. The weights are random: what matters is the data flow, not the meaning.',
    },
    params: { ...BASE_PARAMS, selected: GATTO, stage: 0 },
    prompts: [
      {
        text: {
          it: 'Vai all’uscita dell’attenzione del primo blocco, per «gatto».',
          en: 'Go to the output of the first block’s attention, for “cat”.',
        },
        apply: { selected: GATTO, stage: 2 },
        explanation: {
          it: 'L’attenzione scrive un vettore di norma 2.01, lungo 1.24 volte il flusso di «gatto» (norma 1.63). Il passo successivo, la somma, porta il flusso a norma 2.22: ogni sottostrato aggiunge, non sostituisce.',
          en: 'The attention writes a vector of norm 2.01, 1.24 times as long as the stream of “cat” (norm 1.63). The next stage, the sum, brings the stream to norm 2.22: each sublayer adds, it does not replace.',
        },
        expect: { kind: 'stage', norm: 2.01, added: 1.24, stream: 1.63 },
      },
      {
        text: {
          it: 'Vai alla prima LayerNorm. Quanto vale la norma della copia normalizzata?',
          en: 'Go to the first LayerNorm. What is the norm of the normalized copy?',
        },
        apply: { selected: GATTO, stage: 1 },
        explanation: {
          it: 'La copia ha media 0 e deviazione standard 1 su 8 componenti, quindi norma √8 ≈ 2.83, anche se il flusso ha norma solo 1.63. La LayerNorm cambia la copia che l’attenzione legge, non il flusso: nella somma successiva si usa ancora il flusso originale.',
          en: 'The copy has mean 0 and standard deviation 1 over 8 components, so its norm is √8 ≈ 2.83, even though the stream has norm only 1.63. The LayerNorm changes the copy the attention reads, not the stream: the next sum still uses the original stream.',
        },
        expect: { kind: 'stage', norm: 2.83, mean: 0, std: 1, stream: 1.63 },
      },
      {
        text: {
          it: 'Vai alla fine del secondo blocco. Quanto è cresciuto il flusso di «gatto»?',
          en: 'Go to the end of the second block. How much has the stream of “cat” grown?',
        },
        apply: { selected: GATTO, stage: 12 },
        explanation: {
          it: 'La norma è passata da 1.63 (embedding più posizione) a 5.31: circa 3.3 volte. Nessuno strato la riscala, perché ogni sottostrato somma il proprio contributo e basta.',
          en: 'The norm went from 1.63 (embedding plus position) to 5.31: about 3.3 times. No layer rescales it, because each sublayer just adds its contribution.',
        },
        expect: { kind: 'stage', norm: 5.31, stream: 5.31 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'La maschera causale', en: 'The causal mask' },
    description: {
      it: 'Sostituisci una parola e guarda i vettori degli altri token. Con la maschera causale ogni token vede solo sé stesso e i precedenti: cambiare un token successivo non può toccare quelli prima. Spegni la maschera e la garanzia sparisce.',
      en: 'Replace a word and watch the vectors of the other tokens. With the causal mask each token sees only itself and the earlier ones: changing a later token cannot touch the ones before it. Switch the mask off and the guarantee disappears.',
    },
    params: { ...BASE_PARAMS, selected: LAST, stage: 6 },
    prompts: [
      {
        text: {
          it: 'L’ultima parola, «latte», diventa «acqua».',
          en: 'The last word, “milk”, becomes “water”.',
        },
        apply: { tokens: [0, GATTO, 3, 0, ACQUA], selected: LAST, masked: true },
        explanation: {
          it: 'I primi quattro token hanno vettori identici, cifra per cifra, in tutti gli stadi: il loro calcolo non guarda mai l’ultimo. Cambia solo il vettore dell’ultimo token. Per questo in addestramento si può calcolare l’uscita di tutte le posizioni in un solo passaggio.',
          en: 'The first four tokens have identical vectors, digit for digit, at every stage: their computation never looks at the last one. Only the last token’s vector changes. This is why training can compute the output of every position in a single pass.',
        },
        expect: { kind: 'edit', status: 'causal', identical: 4, changed: 1 },
      },
      {
        text: {
          it: 'La seconda parola, «gatto», diventa «cane».',
          en: 'The second word, “cat”, becomes “dog”.',
        },
        apply: { tokens: [0, CANE, 3, 0, 5], selected: 1, masked: true },
        explanation: {
          it: 'Solo il primo token, che sta prima della modifica, resta identico. Gli altri quattro cambiano: ognuno di essi ha «gatto» (ora «cane») tra i token che può leggere, con peso positivo.',
          en: 'Only the first token, which comes before the edit, stays identical. The other four change: each of them has “cat” (now “dog”) among the tokens it can read, with positive weight.',
        },
        expect: { kind: 'edit', status: 'causal', identical: 1, changed: 4 },
      },
      {
        text: {
          it: 'Stessa modifica dell’ultima parola, ma con la maschera spenta.',
          en: 'The same edit of the last word, but with the mask switched off.',
        },
        apply: { tokens: [0, GATTO, 3, 0, ACQUA], selected: LAST, masked: false },
        explanation: {
          it: 'Ora ogni token legge anche quelli successivi, quindi cambiare l’ultima parola sposta i vettori di tutti, anche dei primi quattro. È l’attenzione bidirezionale degli encoder; in un modello che genera testo sarebbe un imbroglio, perché la risposta sarebbe già nell’ingresso.',
          en: 'Now every token also reads the later ones, so changing the last word moves the vectors of all of them, even the first four. This is the bidirectional attention of encoders; in a text-generating model it would be cheating, because the answer would already be in the input.',
        },
        expect: { kind: 'edit', status: 'leak', identical: 0, changed: 5 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Contare i parametri', en: 'Counting the parameters' },
    description: {
      it: 'Un blocco ha 12d² + 13d parametri (con i bias). Confronta il modello giocattolo con GPT-2 small (d = 768, 12 blocchi) e guarda dove stanno i numeri: nell’MLP, nell’attenzione, nelle LayerNorm e nella tabella di embedding.',
      en: 'One block has 12d² + 13d parameters (with biases). Compare the toy model with GPT-2 small (d = 768, 12 blocks) and see where the numbers live: in the MLP, in the attention, in the LayerNorms and in the embedding table.',
    },
    params: { ...BASE_PARAMS, count: PRESETS.toy },
    prompts: [
      {
        text: {
          it: 'Scegli GPT-2 small. Quanti parametri ha un blocco?',
          en: 'Choose GPT-2 small. How many parameters does one block have?',
        },
        apply: { count: PRESETS.gpt2 },
        explanation: {
          it: '12·768² + 13·768 = 7.087.872 parametri per blocco, dei quali l’MLP ne ha 4.722.432, cioè il 66.6%: circa due terzi. L’attenzione ne ha un terzo, le LayerNorm lo 0.04%.',
          en: '12·768² + 13·768 = 7,087,872 parameters per block, of which the MLP has 4,722,432, that is 66.6%: about two thirds. The attention has a third, the LayerNorms 0.04%.',
        },
        expect: { kind: 'count', block: 7087872, mlpShare: 0.666 },
      },
      {
        text: {
          it: 'GPT-2 small senza bias. Quanto cambia il blocco?',
          en: 'GPT-2 small without biases. How much does the block change?',
        },
        apply: { count: { ...PRESETS.gpt2, bias: false } },
        explanation: {
          it: 'Senza bias (e senza β) un blocco ha 12d² + 2d = 7.079.424 parametri: solo 8.448 in meno, lo 0.12%. Il conteggio è dominato dai termini in d²; i bias contano poco.',
          en: 'Without biases (and without β) a block has 12d² + 2d = 7,079,424 parameters: only 8,448 fewer, 0.12%. The count is dominated by the d² terms; the biases hardly matter.',
        },
        expect: { kind: 'count', block: 7079424 },
      },
      {
        text: {
          it: 'GPT-2 small. Quale quota del totale è tabella di embedding (con le posizioni)?',
          en: 'GPT-2 small. What share of the total is the embedding table (with positions)?',
        },
        apply: { count: PRESETS.gpt2 },
        explanation: {
          it: 'Embedding e posizioni valgono 39.383.808 parametri su 124.439.808: il 31.6% (la riga «Embedding e resto» segna 31.7% perché include anche la LayerNorm finale, 1.536 parametri). Nel modello giocattolo, con 7 parole, la tabella è il 3.1% del totale: il vocabolario grande pesa molto, i blocchi pesano il resto.',
          en: 'Embedding and positions are 39,383,808 parameters out of 124,439,808: 31.6% (the “Embedding and rest” row shows 31.7% because it also includes the final LayerNorm, 1,536 parameters). In the toy model, with 7 words, the table is 3.1% of the total: the big vocabulary weighs a lot, the blocks weigh the rest.',
        },
        expect: { kind: 'count', embedShare: 0.316, total: 124439808 },
      },
      {
        text: {
          it: 'Raddoppia d a 1536 mantenendo 12 blocchi. Di quanto cresce un blocco?',
          en: 'Double d to 1536 keeping 12 blocks. By how much does a block grow?',
        },
        apply: { count: { ...PRESETS.gpt2, d: 1536 } },
        explanation: {
          it: 'Un blocco passa a 28.331.520 parametri, 4.0 volte quelli di prima: raddoppiare d quadruplica i termini in d² (e raddoppia solo quelli in d).',
          en: 'A block grows to 28,331,520 parameters, 4.0 times as many as before: doubling d quadruples the d² terms (and only doubles the ones in d).',
        },
        expect: { kind: 'count', block: 28331520 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): TbScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
