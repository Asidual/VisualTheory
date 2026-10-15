import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { EffParams } from './derive';
import type { MoeRegime } from './moe';
import type { QuantRegime } from './quant';
import type { LoraRegime } from './lora';
import type { MemoryRegime } from './kv';

type Range = [min: number, max: number];

export interface EfficiencyPrompt extends GuidedPromptData<EffParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    rowsNoCache?: number;
    rowsCache?: number;
    cacheGiB?: Range;
    /** Cache of MHA divided by the cache of the selected attention. */
    savingVsMha?: Range;
    memoryRegime?: MemoryRegime;
    ratioToWeights?: Range;
    loraError?: Range;
    loraParams?: number;
    loraRegime?: LoraRegime;
    zeroFraction?: Range;
    bulkError?: Range;
    quantRegime?: QuantRegime;
    dropped?: Range;
    peakRatio?: Range;
    utilization?: Range;
    scaled?: Range;
    moeRegime?: MoeRegime;
  };
}

export type EfficiencyScenario = ScenarioData<EffParams, EfficiencyPrompt>;

export const BASE: EffParams = {
  step: 0,
  preset: 'llama2-7b',
  attention: 'mha',
  contextExp: 12,
  batchExp: 0,
  bits: 16,
  part: 'lora',
  rank: 2,
  quantBits: 8,
  quantMode: 'tensor',
  groupExp: 5,
  outliers: true,
  topK: 2,
  capacity: 1,
  balance: false,
};

export const scenarios: EfficiencyScenario[] = [
  {
    id: 'easy',
    title: { it: 'KV cache', en: 'KV cache' },
    description: {
      it: 'Genera una frase un token alla volta. Senza cache, ogni passo ricalcola le righe K e V di tutti i token precedenti: il lavoro cresce con il quadrato della lunghezza. Con la cache ogni passo aggiunge una riga sola, ma la cache occupa memoria: scegli un modello, la lunghezza del contesto e il batch.',
      en: 'Generate a sentence one token at a time. Without a cache, every step recomputes the K and V rows of all earlier tokens: the work grows with the square of the length. With the cache each step adds a single row, but the cache takes memory: pick a model, the context length and the batch.',
    },
    params: { ...BASE },
    prompts: [
      {
        text: { it: 'Premi «Provalo»: vai alla fine della frase (8 token). Quante righe K/V sono state calcolate in tutto?', en: 'Press “Try it”: jump to the end of the sentence (8 tokens). How many K/V rows were computed in total?' },
        apply: { step: 8 },
        explanation: {
          it: 'Senza cache: 1 + 2 + … + 8 = 36 righe. Con la cache: 8, una per passo. Il rapporto è (n + 1)/2, quindi cresce con la lunghezza: a 8 token è 4.5, a 1000 token sarebbe circa 500.',
          en: 'Without a cache: 1 + 2 + … + 8 = 36 rows. With the cache: 8, one per step. The ratio is (n + 1)/2, so it grows with the length: it is 4.5 at 8 tokens and would be about 500 at 1000 tokens.',
        },
        expect: { rowsNoCache: 36, rowsCache: 8 },
      },
      {
        text: { it: 'Llama 2 7B, contesto di 4096 token, batch 1, 16 bit, nessuna condivisione di K e V (MHA).', en: 'Llama 2 7B, 4096-token context, batch 1, 16 bits, no sharing of K and V (MHA).' },
        apply: { preset: 'llama2-7b', attention: 'mha', contextExp: 12, batchExp: 0, bits: 16 },
        explanation: {
          it: 'La cache pesa 2 · 32 · 32 · 128 · 4096 · 2 byte = 2 147 483 648 byte = 2 GiB (1 GiB = 1 073 741 824 byte). I pesi del modello, nominali 7 miliardi a 2 byte, sono circa 13 GiB: la cache di una sola sequenza è già circa il 15% dei pesi.',
          en: 'The cache weighs 2 · 32 · 32 · 128 · 4096 · 2 bytes = 2,147,483,648 bytes = 2 GiB (1 GiB = 1,073,741,824 bytes). The model weights, nominally 7 billion at 2 bytes, are about 13 GiB: the cache of a single sequence is already about 15% of the weights.',
        },
        expect: { cacheGiB: [2, 2], ratioToWeights: [0.14, 0.16], memoryRegime: 'small' },
      },
      {
        text: { it: 'Stesso modello, ma con un batch di 32 sequenze.', en: 'Same model, but with a batch of 32 sequences.' },
        apply: { preset: 'llama2-7b', attention: 'mha', contextExp: 12, batchExp: 5, bits: 16 },
        explanation: {
          it: 'La cache è proporzionale al batch: 32 · 2 GiB = 64 GiB, circa 5 volte i pesi (nominali) del modello. Con molte richieste in parallelo la memoria che serve alla cache supera quella dei pesi.',
          en: 'The cache is proportional to the batch: 32 · 2 GiB = 64 GiB, about 5 times the (nominal) weights of the model. With many requests in parallel the memory needed by the cache exceeds that of the weights.',
        },
        expect: { cacheGiB: [64, 64], ratioToWeights: [4.8, 5], memoryRegime: 'dominant' },
      },
      {
        text: { it: 'Llama 2 70B senza la condivisione di K e V (MHA, 64 teste K/V), poi premi «GQA».', en: 'Llama 2 70B without sharing K and V (MHA, 64 K/V heads), then press “GQA”.' },
        apply: { preset: 'llama2-70b', attention: 'mha', contextExp: 12, batchExp: 0, bits: 16 },
        explanation: {
          it: 'Con 64 teste K/V la cache di una sequenza da 4096 token sarebbe 2 · 80 · 64 · 128 · 4096 · 2 byte = 10 GiB. Il modello reale usa 8 teste K/V (GQA): 1.25 GiB, cioè 8 volte meno. Premi «GQA» per vederlo. Con la MQA (una sola testa) sarebbero circa 0.16 GiB.',
          en: 'With 64 K/V heads the cache of one 4096-token sequence would be 2 · 80 · 64 · 128 · 4096 · 2 bytes = 10 GiB. The real model uses 8 K/V heads (GQA): 1.25 GiB, that is 8 times less. Press “GQA” to see it. With MQA (a single head) it would be about 0.16 GiB.',
        },
        expect: { cacheGiB: [10, 10], savingVsMha: [1, 1] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'LoRA e quantizzazione', en: 'LoRA and quantization' },
    description: {
      it: 'Due modi per far stare un modello in meno memoria o per adattarlo con pochi parametri. LoRA: un aggiornamento ΔW di rango basso, qui approssimato nel modo migliore possibile con la SVD troncata. Quantizzazione: pesi interi con un fattore di scala, per tensore o per gruppo, con alcuni pesi anomali (outlier).',
      en: 'Two ways to fit a model in less memory or to adapt it with few parameters. LoRA: a low-rank update ΔW, here approximated as well as possible by the truncated SVD. Quantization: integer weights with a scale factor, per tensor or per group, with a few outlier weights.',
    },
    params: { ...BASE, part: 'lora', rank: 2 },
    prompts: [
      {
        text: { it: 'LoRA: imposta il rango r = 1.', en: 'LoRA: set the rank r = 1.' },
        apply: { part: 'lora', rank: 1 },
        explanation: {
          it: 'Con r = 1 resta circa il 59% dell’errore relativo: un solo prodotto esterno non basta, perché ΔW ha quattro direzioni forti. Servono 128 parametri invece di 4096 (3.1%).',
          en: 'With r = 1 about 59% of the relative error remains: a single outer product is not enough, because ΔW has four strong directions. It takes 128 parameters instead of 4096 (3.1%).',
        },
        expect: { loraError: [0.55, 0.63], loraParams: 128, loraRegime: 'poor' },
      },
      {
        text: { it: 'LoRA: imposta il rango r = 4, il rango del segnale.', en: 'LoRA: set the rank r = 4, the rank of the signal.' },
        apply: { part: 'lora', rank: 4 },
        explanation: {
          it: 'L’errore scende a circa il 10%: quello che resta è il rumore che abbiamo aggiunto. Salendo a r = 16 si arriva a circa il 7%, ma si spendono 4 volte i parametri per guadagnare poco. Con r = 4 i parametri sono 512 su 4096 (12.5%).',
          en: 'The error drops to about 10%: what remains is the noise we added. Going up to r = 16 reaches about 7%, but it spends 4 times the parameters for little gain. With r = 4 the parameters are 512 out of 4096 (12.5%).',
        },
        expect: { loraError: [0.09, 0.105], loraParams: 512, loraRegime: 'good' },
      },
      {
        text: { it: 'Quantizzazione: int8 con un solo fattore di scala per tutto il tensore, outlier presenti.', en: 'Quantization: int8 with a single scale for the whole tensor, outliers present.' },
        apply: { part: 'quant', quantBits: 8, quantMode: 'tensor', outliers: true },
        explanation: {
          it: 'L’outlier più grande (1.1) fissa la scala a 1.1/127 ≈ 0.0087, quasi la metà della deviazione standard dei pesi normali (0.02). Circa il 14% dei pesi diventa esattamente 0 e l’errore sui pesi normali è circa il 12%.',
          en: 'The largest outlier (1.1) sets the scale to 1.1/127 ≈ 0.0087, which is almost half the standard deviation of the ordinary weights (0.02). About 14% of the weights become exactly 0 and the error on the ordinary weights is about 12%.',
        },
        expect: { zeroFraction: [0.1, 0.18], bulkError: [0.1, 0.14], quantRegime: 'degraded' },
      },
      {
        text: { it: 'Quantizzazione: int8 con gruppi di 16 pesi, outlier presenti.', en: 'Quantization: int8 with groups of 16 weights, outliers present.' },
        apply: { part: 'quant', quantBits: 8, quantMode: 'group', groupExp: 4, outliers: true },
        explanation: {
          it: 'Ogni gruppo ha la sua scala: solo i gruppi che contengono un outlier (3 su 16) hanno una scala grande. L’errore sui pesi normali scende a circa il 4% e solo l’1% dei pesi diventa 0. Il prezzo: 16 fattori di scala da memorizzare invece di uno.',
          en: 'Every group has its own scale: only the groups that contain an outlier (3 out of 16) have a large scale. The error on the ordinary weights drops to about 4% and only 1% of the weights become 0. The price: 16 scale factors to store instead of one.',
        },
        expect: { zeroFraction: [0, 0.03], bulkError: [0.03, 0.05], quantRegime: 'good' },
      },
      {
        text: { it: 'Quantizzazione: int4 con un solo fattore di scala, outlier presenti.', en: 'Quantization: int4 with a single scale, outliers present.' },
        apply: { part: 'quant', quantBits: 4, quantMode: 'tensor', outliers: true },
        explanation: {
          it: 'Con int4 i livelli sono solo −7…7 e la scala vale 1.1/7 ≈ 0.157: tutti i pesi normali (sotto 0.1) cadono sul livello 0. Circa il 99% dei pesi diventa 0 e l’errore sui pesi normali è del 100%: restano solo gli outlier.',
          en: 'With int4 the levels are only −7…7 and the scale is 1.1/7 ≈ 0.157: all the ordinary weights (below 0.1) fall on level 0. About 99% of the weights become 0 and the error on the ordinary weights is 100%: only the outliers survive.',
        },
        expect: { zeroFraction: [0.97, 1], bulkError: [0.99, 1.01], quantRegime: 'broken' },
      },
      {
        text: { it: 'Quantizzazione: int4 con gruppi di 8 pesi, outlier presenti.', en: 'Quantization: int4 with groups of 8 weights, outliers present.' },
        apply: { part: 'quant', quantBits: 4, quantMode: 'group', groupExp: 3, outliers: true },
        explanation: {
          it: 'Con gruppi piccoli i pesi normali tornano a usare i livelli: l’errore sui pesi normali scende dal 100% a circa il 28%. È ancora molto: int4 ha solo 15 livelli. Per questo i metodi a 4 bit usano gruppi piccoli e formati di dati migliori.',
          en: 'With small groups the ordinary weights use the levels again: the error on the ordinary weights falls from 100% to about 28%. It is still a lot: int4 has only 15 levels. That is why 4-bit methods use small groups and better data formats.',
        },
        expect: { zeroFraction: [0.12, 0.22], bulkError: [0.25, 0.31], quantRegime: 'degraded' },
      },
      {
        text: { it: 'Quantizzazione: int4 con un solo fattore di scala, ma senza outlier.', en: 'Quantization: int4 with a single scale, but without outliers.' },
        apply: { part: 'quant', quantBits: 4, quantMode: 'tensor', outliers: false },
        explanation: {
          it: 'Senza outlier la scala è fissata dal peso normale più grande (circa 0.06) e l’errore è di circa il 10%: non è perfetto, ma niente collasso. Il crollo dell’esempio precedente è colpa degli outlier, non dei 4 bit in sé.',
          en: 'Without outliers the scale is set by the largest ordinary weight (about 0.06) and the error is about 10%: not perfect, but no collapse. The collapse of the previous example is due to the outliers, not to the 4 bits themselves.',
        },
        expect: { zeroFraction: [0.1, 0.2], bulkError: [0.08, 0.13], quantRegime: 'degraded' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Mixture of Experts', en: 'Mixture of Experts' },
    description: {
      it: '48 token in 2D passano da un router che assegna a ciascuno i suoi esperti (top-k). Ogni esperto ha una capacità: i token in eccesso vengono scartati. Il carico non è uniforme; la perdita di bilanciamento di Switch Transformer lo misura e un bias del router lo corregge.',
      en: '48 tokens in 2D go through a router that gives each of them its experts (top-k). Every expert has a capacity: the tokens in excess are dropped. The load is not uniform; the Switch Transformer load-balancing loss measures it and a router bias corrects it.',
    },
    params: { ...BASE, topK: 2, capacity: 1, balance: false },
    prompts: [
      {
        text: { it: 'Un solo esperto per token (top-1, come in Switch Transformer), capacità 1.0.', en: 'A single expert per token (top-1, as in the Switch Transformer), capacity 1.0.' },
        apply: { topK: 1, capacity: 1, balance: false },
        explanation: {
          it: 'Il carico è 22, 9, 10, 7 token per esperto contro una capacità di 12: l’esperto 1 ne riceve quasi il doppio del carico ideale (12) e ne scarta 10 su 48 (circa il 21%). Gli altri tre hanno posto libero ma non possono aiutarlo.',
          en: 'The load is 22, 9, 10, 7 tokens per expert against a capacity of 12: expert 1 receives almost twice the ideal load (12) and drops 10 out of 48 tokens (about 21%). The other three have free room but cannot help.',
        },
        expect: { dropped: [9, 11], peakRatio: [1.8, 1.87], moeRegime: 'dropping' },
      },
      {
        text: { it: 'Con top-2 e capacità 1.0, attiva «Bilancia».', en: 'With top-2 and capacity 1.0, switch on “Balance”.' },
        apply: { topK: 2, capacity: 1, balance: true },
        explanation: {
          it: 'Pochi passi di discesa del gradiente sul bias del router, con la perdita di bilanciamento, spostano i confini tra le regioni: il carico diventa circa uniforme (intorno a 24 token per esperto, l’ideale), E·Σ f·P scende verso 1 e le assegnazioni scartate passano da 16 a non più di 2.',
          en: 'A few gradient-descent steps on the router bias, with the balancing loss, move the boundaries between the regions: the load becomes roughly uniform (around 24 tokens per expert, the ideal), E·Σ f·P goes down toward 1 and the dropped assignments go from 16 to at most 2.',
        },
        expect: { dropped: [0, 2], peakRatio: [1, 1.1], scaled: [0.99, 1.01] },
      },
      {
        text: { it: 'Senza bilanciamento, alza la capacità a 1.5.', en: 'Without balancing, raise the capacity to 1.5.' },
        apply: { topK: 2, capacity: 1.5, balance: false },
        explanation: {
          it: 'Ora nessun token viene scartato (la capacità è 36 e il carico massimo 35), ma il prezzo è lo spreco: 144 posti riservati e solo 96 usati, circa il 67%. Una capacità alta nasconde lo squilibrio invece di curarlo.',
          en: 'Now no token is dropped (the capacity is 36 and the maximum load is 35), but the price is waste: 144 slots reserved and only 96 used, about 67%. A high capacity hides the imbalance instead of curing it.',
        },
        expect: { dropped: [0, 0], utilization: [0.66, 0.68], peakRatio: [1.4, 1.5] },
      },
      {
        text: { it: 'Top-1, capacità 1.25 e «Bilancia» attivo.', en: 'Top-1, capacity 1.25 and “Balance” on.' },
        apply: { topK: 1, capacity: 1.25, balance: true },
        explanation: {
          it: 'Il carico è quasi esattamente 12 per esperto (48/4) e con capacità 15 non si scarta nulla. E·Σ f·P è circa 1: il minimo della perdita di Switch Transformer, α·1 con α = 0.01.',
          en: 'The load is almost exactly 12 per expert (48/4) and with capacity 15 nothing is dropped. E·Σ f·P is about 1: the minimum of the Switch Transformer loss, α·1 with α = 0.01.',
        },
        expect: { dropped: [0, 0], peakRatio: [1, 1.1], scaled: [0.99, 1.01], moeRegime: 'balanced' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): EfficiencyScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
