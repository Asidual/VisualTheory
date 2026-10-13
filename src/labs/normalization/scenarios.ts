import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { LabParams } from './model';

export type NormPrompt = GuidedPromptData<LabParams>;
export type NormScenario = ScenarioData<LabParams, NormPrompt>;

const base: LabParams = {
  norm: 'batch',
  mode: 'train',
  B: 8,
  gamma: 1,
  beta: 0,
  alpha: 0.1,
  feature: 3,
  example: 2,
  warmup: 0,
  warmupB: 8,
};

export const scenarios: NormScenario[] = [
  {
    id: 'easy',
    title: { it: 'BatchNorm su scale diverse', en: 'BatchNorm on different scales' },
    description: {
      it: 'Sei feature con medie e scale molto diverse (per esempio la terza sta attorno a 12, la prima varia di pochi decimi). La BatchNorm porta ogni colonna a media 0 e deviazione standard 1, poi γ e β le rimettono dove vuoi tu.',
      en: 'Six features with very different means and scales (the third sits around 12, the first varies by a few tenths). BatchNorm brings every column to mean 0 and standard deviation 1, then γ and β put them wherever you like.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Imposta γ = 2 e β = 1.',
          en: 'Set γ = 2 and β = 1.',
        },
        apply: { gamma: 2, beta: 1 },
        explanation: {
          it: 'La colonna evidenziata esce con media β = 1 e deviazione standard γ = 2: dopo aver standardizzato, il livello e la larghezza li decidono i due parametri imparabili.',
          en: 'The highlighted column comes out with mean β = 1 and standard deviation γ = 2: after standardizing, the two learnable parameters decide the level and the width.',
        },
      },
      {
        text: {
          it: 'Evidenzia la sesta feature, quella con la scala più piccola.',
          en: 'Highlight the sixth feature, the one with the smallest scale.',
        },
        apply: { feature: 6 },
        explanation: {
          it: 'Prima la colonna varia di circa 0.2 attorno a 6; dopo ha di nuovo media 0 e deviazione standard 1. La differenza di scala con la quinta feature, oltre 20 volte più dispersa, è sparita: ogni colonna ora ha la stessa dimensione.',
          en: 'Before, the column varies by about 0.2 around 6; after, it again has mean 0 and standard deviation 1. The scale gap with the fifth feature, over 20 times more spread out, is gone: every column now has the same size.',
        },
      },
      {
        text: {
          it: 'Evidenzia la quinta feature, quella con la scala più grande.',
          en: 'Highlight the fifth feature, the one with the largest scale.',
        },
        apply: { feature: 5 },
        explanation: {
          it: 'Qui i valori coprono da circa −9 a +7 e dominano il grafico «prima». Dopo la BatchNorm la colonna è larga quanto tutte le altre: media 0, deviazione standard 1.',
          en: 'Here the values go from about −9 to +7 and dominate the “before” chart. After BatchNorm the column is as wide as all the others: mean 0, standard deviation 1.',
        },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'LayerNorm contro RMSNorm', en: 'LayerNorm versus RMSNorm' },
    description: {
      it: 'Stessa matrice, ma ora il gruppo è una riga: un solo esempio con le sue sei feature. LayerNorm sottrae la media della riga e divide per la deviazione standard; RMSNorm divide soltanto per la radice del valore quadratico medio.',
      en: 'Same matrix, but now the group is a row: one example with its six features. LayerNorm subtracts the row mean and divides by the standard deviation; RMSNorm only divides by the root mean square.',
    },
    params: { ...base, norm: 'layer' },
    prompts: [
      {
        text: {
          it: 'Passa a RMSNorm.',
          en: 'Switch to RMSNorm.',
        },
        apply: { norm: 'rms' },
        explanation: {
          it: 'La media della riga non viene tolta: l’uscita ha media circa 0.52 invece di 0 e deviazione standard circa 0.86 invece di 1. In compenso la radice del valore quadratico medio vale esattamente 1.',
          en: 'The row mean is not removed: the output has mean about 0.52 instead of 0 and standard deviation about 0.86 instead of 1. In return its root mean square is exactly 1.',
        },
      },
      {
        text: {
          it: 'Riduci il batch a B = 2.',
          en: 'Reduce the batch to B = 2.',
        },
        apply: { B: 2 },
        explanation: {
          it: 'L’esempio 2 esce identico a prima: LayerNorm guarda solo la propria riga, quindi non le importa quanti altri esempi ci sono. Con la BatchNorm lo stesso passo cambierebbe tutte le colonne.',
          en: 'Example 2 comes out identical to before: LayerNorm only looks at its own row, so it does not care how many other examples there are. With BatchNorm the same step would change every column.',
        },
      },
      {
        text: {
          it: 'Passa all’inferenza.',
          en: 'Switch to inference.',
        },
        apply: { mode: 'infer' },
        explanation: {
          it: 'Nessun cambiamento: LayerNorm calcola media e varianza dalla riga sia in addestramento sia in inferenza, e non ha medie correnti da portarsi dietro.',
          en: 'Nothing changes: LayerNorm computes mean and variance from the row both in training and at inference, and has no running averages to carry around.',
        },
      },
      {
        text: {
          it: 'Torna alla BatchNorm con la stessa matrice.',
          en: 'Go back to BatchNorm with the same matrix.',
        },
        apply: { norm: 'batch' },
        explanation: {
          it: 'Gli stessi numeri, un’altra uscita: ora è la colonna a essere standardizzata (media 0, deviazione standard 1), non più la riga, e la riga 2 non ha più media 0.',
          en: 'The same numbers, a different output: now the column is standardized (mean 0, standard deviation 1), not the row any more, and row 2 no longer has mean 0.',
        },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Batch minuscolo e inferenza', en: 'Tiny batch and inference' },
    description: {
      it: 'BatchNorm con soli B = 2 esempi: le statistiche del batch sono pochissimi numeri. Poi si passa all’inferenza, dove si usano le medie e le varianze correnti accumulate durante l’addestramento (aggiornamento con peso α).',
      en: 'BatchNorm with just B = 2 examples: the batch statistics rest on very few numbers. Then switch to inference, where it uses the running means and variances collected during training (updated with weight α).',
    },
    params: { ...base, B: 2 },
    prompts: [
      {
        text: {
          it: 'Riduci il batch a B = 1 e metti β = 1.',
          en: 'Reduce the batch to B = 1 and set β = 1.',
        },
        apply: { B: 1, beta: 1 },
        explanation: {
          it: 'Con un solo valore per colonna la varianza è 0 e x̂ = 0: ogni uscita vale β = 1, qualunque fosse l’ingresso. L’informazione è sparita.',
          en: 'With a single value per column the variance is 0 and x̂ = 0: every output equals β = 1, whatever the input was. The information is gone.',
        },
      },
      {
        text: {
          it: 'Con B = 2, imposta γ = 2 e β = 0.5.',
          en: 'With B = 2, set γ = 2 and β = 0.5.',
        },
        apply: { B: 2, gamma: 2, beta: 0.5 },
        explanation: {
          it: 'I due punti della colonna evidenziata finiscono sempre a β − γ = −1.5 e β + γ = 2.5, comunque siano i valori di partenza: resta solo quale dei due è più grande.',
          en: 'The two points of the highlighted column always end at β − γ = −1.5 and β + γ = 2.5, whatever the starting values: only which one is larger survives.',
        },
      },
      {
        text: {
          it: 'Passa all’inferenza dopo soli 3 passi di addestramento (batch da 16).',
          en: 'Switch to inference after only 3 training steps (batches of 16).',
        },
        apply: { mode: 'infer', B: 8, warmup: 3, warmupB: 16 },
        explanation: {
          it: 'Con α = 0.1 le medie correnti partono da 0 e le varianze da 1: dopo 3 passi la media della feature 3 è circa 3.3 invece di 12. Il modello in inferenza vede valori mai normalizzati e sbaglia di molto.',
          en: 'With α = 0.1 the running means start at 0 and the variances at 1: after 3 steps the mean of feature 3 is about 3.3 instead of 12. The model at inference sees values that were never normalized and is far off.',
        },
      },
      {
        text: {
          it: 'Dopo 100 passi di addestramento (batch da 16), passa all’inferenza con un solo esempio (B = 1).',
          en: 'After 100 training steps (batches of 16), switch to inference with a single example (B = 1).',
        },
        apply: { mode: 'infer', B: 1, warmup: 100, warmupB: 16 },
        explanation: {
          it: 'Ora le statistiche correnti sono vicine ai valori veri e un esempio da solo viene normalizzato bene (scarto massimo sotto 0.1), cosa impossibile in addestramento con B = 1. Per questo si usano le medie correnti.',
          en: 'Now the running statistics are close to the true values and a lone example is normalized well (largest gap below 0.1), something impossible in training with B = 1. That is why the running averages exist.',
        },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): NormScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
