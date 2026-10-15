import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { PresetId } from './model';

/** Easy: a fixed arrangement of five features in two dimensions, one input, no training. */
export interface EasyParams {
  preset: PresetId;
  /** Which of the five features are switched on. */
  active: boolean[];
  /** Value of every active feature (the inactive ones are 0). */
  strength: number;
  /** The same bias b for every output ReLU. */
  bias: number;
  /** Which hidden neuron (coordinate of h) the "what does a neuron read" panel shows. */
  neuron: 0 | 1;
}

/** Medium: the toy model of superposition trained live. */
export interface MediumParams {
  /** S: probability that a feature is zero. */
  sparsity: number;
  /** α in the importance I_i = α^(i−1). */
  decay: number;
  seed: number;
}

/** Hard: a sparse autoencoder trained live on the hidden vectors of a fixed superposed model. */
export interface HardParams {
  /** Number of latents. */
  k: number;
  /** λ: weight of the L1 penalty. */
  lambda: number;
  seed: number;
}

export type EasyPrompt = GuidedPromptData<EasyParams>;
export type MediumPrompt = GuidedPromptData<MediumParams>;
export type HardPrompt = GuidedPromptData<HardParams>;

export const BIAS_RANGE = { min: -0.6, max: 0.2, step: 0.01 } as const;
export const STRENGTH_RANGE = { min: 0.2, max: 1, step: 0.05 } as const;
export const SPARSITY_RANGE = { min: 0, max: 0.99, step: 0.01 } as const;
export const DECAY_RANGE = { min: 0.5, max: 1, step: 0.05 } as const;
export const SEED_RANGE = { min: 1, max: 9, step: 1 } as const;
export const K_RANGE = { min: 3, max: 10, step: 1 } as const;
export const LAMBDA_RANGE = { min: 0.003, max: 1.5 } as const;

const on = (...features: number[]): boolean[] => Array.from({ length: 5 }, (_, i) => features.includes(i + 1));

export const easyScenario: ScenarioData<EasyParams, EasyPrompt> = {
  id: 'easy',
  title: { it: 'Direzioni e neuroni', en: 'Directions and neurons' },
  description: {
    it: 'Cinque feature, due dimensioni. Ogni feature è una freccia (una colonna di W); l’ingresso accende alcune feature, la rete le comprime in h = Wx e le ricostruisce con x′ = ReLU(WᵀWx + b). Cambia la disposizione, il bias e le feature accese: dove compare interferenza, e che cosa legge un neurone?',
    en: 'Five features, two dimensions. Each feature is an arrow (a column of W); the input switches some features on, the network squeezes them into h = Wx and rebuilds them with x′ = ReLU(WᵀWx + b). Change the arrangement, the bias and the active features: where does interference appear, and what does a neuron read?',
  },
  params: { preset: 'pentagon', active: on(1), strength: 1, bias: 0, neuron: 0 },
  prompts: [
    {
      text: {
        it: 'Pentagono, solo la feature 1 accesa, bias 0: guarda le altre quattro uscite.',
        en: 'Pentagon, only feature 1 on, bias 0: look at the other four outputs.',
      },
      apply: { preset: 'pentagon', active: on(1), strength: 1, bias: 0 },
      explanation: {
        it: 'Con la sola feature 1 accesa, WᵀWx è la prima colonna di WᵀW: (1, 0.31, −0.81, −0.81, 0.31). La ReLU azzera i due valori negativi, ma le feature 2 e 5, a 72° dalla 1, ricevono cos 72° ≈ 0.31: sono “fantasmi” (interferenza).',
        en: 'With only feature 1 on, WᵀWx is the first column of WᵀW: (1, 0.31, −0.81, −0.81, 0.31). The ReLU zeroes the two negative values, but features 2 and 5, 72° away from 1, receive cos 72° ≈ 0.31: they are “ghosts” (interference).',
      },
    },
    {
      text: {
        it: 'Dal pentagono con una sola feature accesa, porta il bias a −0.31.',
        en: 'From the pentagon with one feature on, set the bias to −0.31.',
      },
      apply: { preset: 'pentagon', active: on(1), strength: 1, bias: -0.31 },
      explanation: {
        it: 'Il bias sottrae 0.31 a ogni uscita prima della ReLU: i fantasmi (0.309 − 0.31 < 0) spariscono, ma anche la feature 1 scende a 1 − 0.31 = 0.69. Un bias negativo filtra l’interferenza piccola al prezzo di un po’ di segnale.',
        en: 'The bias subtracts 0.31 from every output before the ReLU: the ghosts (0.309 − 0.31 < 0) disappear, but feature 1 also drops to 1 − 0.31 = 0.69. A negative bias filters small interference at the price of a little signal.',
      },
    },
    {
      text: {
        it: 'Disposizione ortogonale: accendi solo la feature 3.',
        en: 'Orthogonal arrangement: switch on only feature 3.',
      },
      apply: { preset: 'orthogonal', active: on(3), strength: 1, bias: 0 },
      explanation: {
        it: 'In due dimensioni le direzioni ortogonali sono solo due: la feature 3 ha la colonna nulla in W, quindi h = 0 e la sua uscita è 0. Con basi ortogonali una dimensione serve a una feature, e le altre tre non esistono per la rete.',
        en: 'In two dimensions there are only two orthogonal directions: feature 3 has a zero column in W, so h = 0 and its output is 0. With orthogonal bases one dimension serves one feature, and the other three do not exist for the network.',
      },
    },
    {
      text: {
        it: 'Coppie opposte: accendi insieme le feature 1 e 2, poi prova la 1 da sola.',
        en: 'Antipodal pairs: switch on features 1 and 2 together, then try 1 alone.',
      },
      apply: { preset: 'antipodal', active: on(1, 2), strength: 1, bias: 0 },
      explanation: {
        it: 'La feature 2 è l’opposta della 1: h = x₁w₁ + x₂(−w₁) = 0 quando sono accese insieme, e le due uscite sono 0. Da sola, la 1 si ricostruisce esattamente (la ReLU azzera il −1 sulla 2). Quattro feature in due dimensioni funzionano, finché le due di una coppia non sono quasi mai accese insieme.',
        en: 'Feature 2 is the opposite of 1: h = x₁w₁ + x₂(−w₁) = 0 when both are on, and both outputs are 0. Alone, feature 1 is rebuilt exactly (the ReLU zeroes the −1 on feature 2). Four features in two dimensions work, as long as the two of a pair are almost never on together.',
      },
    },
    {
      text: {
        it: 'Pentagono: guarda quante feature legge il neurone 1.',
        en: 'Pentagon: look at how many features neuron 1 reads.',
      },
      apply: { preset: 'pentagon', active: on(1), strength: 1, bias: 0, neuron: 0 },
      explanation: {
        it: 'Il neurone 1 è la prima coordinata di h, h₁ = Σᵢ W₁ᵢxᵢ, con pesi (1, 0.31, −0.81, −0.81, 0.31): risponde a tutte e cinque le feature, con segni diversi. È polisemantico. Nella disposizione ortogonale il neurone 1 legge la sola feature 1.',
        en: 'Neuron 1 is the first coordinate of h, h₁ = Σᵢ W₁ᵢxᵢ, with weights (1, 0.31, −0.81, −0.81, 0.31): it responds to all five features, with different signs. It is polysemantic. In the orthogonal arrangement neuron 1 reads feature 1 only.',
      },
    },
  ],
};

export const mediumScenario: ScenarioData<MediumParams, MediumPrompt> = {
  id: 'medium',
  title: { it: 'La superposizione si forma', en: 'Superposition emerging' },
  description: {
    it: 'Il modello giocattolo di superposition, addestrato dal vivo con Adam su un flusso casuale ma con seme fisso. Ogni feature vale 0 con probabilità S, altrimenti è uniforme in [0, 1]; la loss pesa la feature i con I = αⁱ⁻¹. Cambia S: con feature dense restano 2 feature ortogonali, con feature rare ne entrano di più.',
    en: 'The toy model of superposition, trained live with Adam on a random but seeded stream. Each feature is 0 with probability S, otherwise uniform in [0, 1]; the loss weights feature i by I = αⁱ⁻¹. Change S: with dense features 2 orthogonal features remain, with rare features more of them fit.',
  },
  params: { sparsity: 0.9, decay: 0.9, seed: 1 },
  prompts: [
    {
      text: {
        it: 'Imposta S = 0 (feature sempre accese) e aspetta la fine dell’addestramento.',
        en: 'Set S = 0 (features always on) and wait for the training to end.',
      },
      apply: { sparsity: 0, decay: 0.9, seed: 1 },
      explanation: {
        it: 'Restano le 2 feature più importanti, in direzioni ortogonali, con norma circa 1. Le altre tre si azzerano e il loro bias si porta verso la media 0.5. È l’analogo di una PCA a due componenti.',
        en: 'The 2 most important features remain, in orthogonal directions, with norm about 1. The other three shrink to zero and their bias moves toward the mean 0.5. It is the analogue of a two-component PCA.',
      },
    },
    {
      text: {
        it: 'Porta S a 0.7 e aspetta la fine.',
        en: 'Set S to 0.7 and wait for the end.',
      },
      apply: { sparsity: 0.7, decay: 0.9, seed: 1 },
      explanation: {
        it: 'Entrano quattro feature su cinque (di solito; con altri semi a volte tre), come due coppie opposte su due assi ortogonali: le due di ogni coppia raramente sono accese insieme. È la prima forma di superposizione.',
        en: 'Four features out of five fit (usually; with other seeds sometimes three), as two antipodal pairs on two orthogonal axes: the two of each pair are rarely on together. It is the first form of superposition.',
      },
    },
    {
      text: {
        it: 'Porta S a 0.99 (feature rarissime) e aspetta la fine.',
        en: 'Set S to 0.99 (very rare features) and wait for the end.',
      },
      apply: { sparsity: 0.99, decay: 0.9, seed: 1 },
      explanation: {
        it: 'Le cinque feature trovano posto, distribuite attorno al cerchio a circa 72° l’una dall’altra (un pentagono), e la loss crolla di due ordini di grandezza rispetto al caso denso. L’interferenza è tollerata perché due feature quasi mai sono accese insieme, e il bias negativo filtra quella residua.',
        en: 'All five features fit, spread around the circle about 72° apart (a pentagon), and the loss drops by two orders of magnitude compared with the dense case. Interference is tolerated because two features are almost never on together, and the negative bias filters what is left.',
      },
    },
    {
      text: {
        it: 'Con S = 0.9, rendi le ultime feature poco importanti: α = 0.5.',
        en: 'With S = 0.9, make the last features unimportant: α = 0.5.',
      },
      apply: { sparsity: 0.9, decay: 0.5, seed: 1 },
      explanation: {
        it: 'Con α = 0.5 la feature 5 pesa 1/16 della feature 1: non vale la pena sacrificare precisione sulle altre per darle spazio, e resta fuori. Restano le prime quattro, su due assi ortogonali. L’importanza decide chi entra.',
        en: 'With α = 0.5 feature 5 weighs 1/16 of feature 1: it is not worth giving up accuracy on the others to make room for it, and it stays out. The first four remain, on two orthogonal axes. Importance decides who gets in.',
      },
    },
  ],
};

export const hardScenario: ScenarioData<HardParams, HardPrompt> = {
  id: 'hard',
  title: { it: 'L’autoencoder sparso', en: 'The sparse autoencoder' },
  description: {
    it: 'Un modello a pentagono (5 feature in 2 dimensioni, direzioni note) produce vettori nascosti h = Wx con x molto sparso. Un autoencoder sparso con k latenti, addestrato dal vivo, deve ritrovare le 5 direzioni usando una penalità λ‖f‖₁ sulle attivazioni. Il λ giusto bilancia sparsità e fedeltà.',
    en: 'A pentagon model (5 features in 2 dimensions, known directions) produces hidden vectors h = Wx with very sparse x. A sparse autoencoder with k latents, trained live, has to find the 5 directions using a penalty λ‖f‖₁ on the activations. The right λ balances sparsity against fidelity.',
  },
  params: { k: 8, lambda: 0.2, seed: 1 },
  prompts: [
    {
      text: {
        it: 'Imposta k = 5 e λ = 0.2: quante direzioni vere ritrova?',
        en: 'Set k = 5 and λ = 0.2: how many true directions does it find?',
      },
      apply: { k: 5, lambda: 0.2 },
      explanation: {
        it: 'Con un λ moderato ogni latente si specializza su una feature: in ogni riga della mappa un solo coseno è vicino a 1, e tutte e 5 le direzioni sono ritrovate. L0 è circa 0.2 (le feature accese sono in media 0.25) e l’errore resta piccolo.',
        en: 'With a moderate λ each latent specializes in one feature: in every row of the map one cosine is close to 1, and all 5 directions are found. L0 is about 0.2 (the features on are 0.25 on average) and the error stays small.',
      },
    },
    {
      text: {
        it: 'Con k = 5, abbassa λ a 0.03.',
        en: 'With k = 5, lower λ to 0.03.',
      },
      apply: { k: 5, lambda: 0.03 },
      explanation: {
        it: 'Con poca penalità la ricostruzione è quasi perfetta, ma i latenti si dividono le feature in modo non pulito: spesso due latenti si accendono insieme, L0 sale a circa 0.4 (contro 0.25 reali) e meno direzioni vere sono ritrovate.',
        en: 'With little penalty the reconstruction is almost perfect, but the latents split the features untidily: often two latents fire together, L0 rises to about 0.4 (against a true 0.25) and fewer true directions are found.',
      },
    },
    {
      text: {
        it: 'Con k = 5, alza λ a 1.',
        en: 'With k = 5, raise λ to 1.',
      },
      apply: { k: 5, lambda: 1 },
      explanation: {
        it: 'Con troppa penalità accendersi costa più di quello che ricostruire fa guadagnare: i latenti si spengono (L0 vicino a 0) e l’errore sale a circa 0.04, il valore che si ha ricostruendo sempre h = 0. Fedeltà sacrificata alla sparsità.',
        en: 'With too much penalty, firing costs more than reconstructing gains: the latents turn off (L0 near 0) and the error rises to about 0.04, the value of always reconstructing h = 0. Fidelity sacrificed to sparsity.',
      },
    },
    {
      text: {
        it: 'Con λ = 0.2, riduci k a 3.',
        en: 'With λ = 0.2, reduce k to 3.',
      },
      apply: { k: 3, lambda: 0.2 },
      explanation: {
        it: 'Con 3 latenti si possono ritrovare al massimo 3 direzioni su 5: le altre feature restano mescolate o ricostruite male, e l’errore è più alto. Il dizionario deve avere almeno tanti elementi quante sono le feature.',
        en: 'With 3 latents at most 3 of the 5 directions can be found: the other features stay mixed up or badly reconstructed, and the error is higher. The dictionary needs at least as many elements as there are features.',
      },
    },
    {
      text: {
        it: 'Con λ = 0.2, porta k a 10.',
        en: 'With λ = 0.2, set k to 10.',
      },
      apply: { k: 10, lambda: 0.2 },
      explanation: {
        it: 'Le 5 direzioni vengono ritrovate lo stesso, e i latenti in più non hanno nulla di nuovo da spiegare: alcuni restano spenti (morti, righe vuote nella mappa), altri si sovrappongono a una feature già trovata. Un dizionario più grande del necessario non peggiora il risultato, ma spreca latenti.',
        en: 'The 5 directions are still found, and the extra latents have nothing new to explain: some stay off (dead, empty rows in the map), others overlap a feature that is already found. A dictionary larger than needed does not hurt the result, but wastes latents.',
      },
    },
  ],
};

export const scenarios = [easyScenario, mediumScenario, hardScenario] as const;

export function getScenario(id: 'easy'): typeof easyScenario;
export function getScenario(id: 'medium'): typeof mediumScenario;
export function getScenario(id: 'hard'): typeof hardScenario;
export function getScenario(id: ScenarioId): (typeof scenarios)[number];
export function getScenario(id: ScenarioId): (typeof scenarios)[number] {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
