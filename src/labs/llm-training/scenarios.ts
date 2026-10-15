import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ScalingRegime } from './model';

export interface LtParams {
  /** log10 of the training budget C, in FLOP (scaling views). */
  logC: number;
  /** log10 of the chosen number of parameters N (scaling views). */
  logN: number;
  /** Preference view: strength β of the KL penalty. */
  beta: number;
  /** Preference view: index of the prompt. */
  prompt: number;
}

/** What a prompt must produce; checked by scenarios.test.ts. */
export type LtExpect =
  | { kind: 'scaling'; regime: ScalingRegime; loss: [number, number]; bestLoss?: [number, number]; excess?: [number, number] }
  | {
      kind: 'preference';
      /** Index of the answer with the largest probability under π*, and the range of that probability. */
      starTop: number;
      starTopShare: [number, number];
      /** KL(π*‖π_ref), in nats. */
      klStar: [number, number];
    };

export interface LtPrompt extends GuidedPromptData<LtParams> {
  expect: LtExpect;
}

export type LtScenario = ScenarioData<LtParams, LtPrompt>;

export const scenarios: LtScenario[] = [
  {
    id: 'easy',
    title: { it: 'Legge di scala', en: 'Scaling law' },
    description: {
      it: 'La loss di un modello addestrato con il budget C cala come una legge di potenza e con rendimenti decrescenti. Ogni curva è un modello di dimensione fissa N: più è grande, più dati (e calcolo) servono prima che superi i modelli piccoli.',
      en: 'The loss of a model trained with budget C falls as a power law, with diminishing returns. Each curve is a model of fixed size N: the bigger it is, the more data (and compute) it needs before it beats the small ones.',
    },
    params: { logC: 22, logN: 9.7, beta: 1, prompt: 0 },
    prompts: [
      {
        text: {
          it: 'Imposta il budget a C = 1e20 FLOP con un modello di circa 0.6 miliardi di parametri (la dimensione ottima).',
          en: 'Set the budget to C = 1e20 FLOP with a model of about 0.6 billion parameters (the optimal size).',
        },
        apply: { logC: 20, logN: 8.8 },
        explanation: {
          it: 'Il punto cade sull’inviluppo: loss prevista 2.60. Con 100 volte più calcolo (1e22) l’inviluppo scende a 2.14 (−0.46), con altre 100 volte (1e24) a 1.91 (−0.23): ogni ×100 dimezza circa la parte riducibile della loss (quella sopra E = 1.69). Rendimenti decrescenti.',
          en: 'The point lies on the envelope: predicted loss 2.60. With 100 times more compute (1e22) the envelope drops to 2.14 (−0.46), and with another 100 times (1e24) to 1.91 (−0.23): each ×100 roughly halves the reducible part of the loss (the part above E = 1.69). Diminishing returns.',
        },
        expect: { kind: 'scaling', regime: 'near', loss: [2.59, 2.62], bestLoss: [2.59, 2.61] },
      },
      {
        text: {
          it: 'Con C = 1e21 FLOP porta il modello a circa 12.6 miliardi di parametri (il massimo con un token per parametro).',
          en: 'With C = 1e21 FLOP take the model to about 12.6 billion parameters (the most you can afford with one token per parameter).',
        },
        apply: { logC: 21, logN: 10.1 },
        explanation: {
          it: 'A parità di calcolo un modello più grande vede meno token: qui 13 miliardi di token per 12.6 miliardi di parametri. Il termine dei dati del fit sale e la loss prevista (2.44) è peggiore di quella del modello da circa 1.8 miliardi di parametri (2.33). Più grande non vuol dire migliore se i dati non crescono con lui.',
          en: 'At equal compute a bigger model sees fewer tokens: here 13 billion tokens for 12.6 billion parameters. The data term of the fit rises and the predicted loss (2.44) is worse than that of the roughly 1.8-billion-parameter model (2.33). Bigger is not better if the data do not grow with it.',
        },
        expect: { kind: 'scaling', regime: 'large', loss: [2.43, 2.45], bestLoss: [2.32, 2.34], excess: [0.1, 0.13] },
      },
      {
        text: {
          it: 'Con C = 1e22 FLOP prova un modello piccolo, 100 milioni di parametri.',
          en: 'With C = 1e22 FLOP try a small model, 100 million parameters.',
        },
        apply: { logC: 22, logN: 8 },
        explanation: {
          it: 'Il modello vede un’enorme quantità di dati, ma il termine del modello non scende sotto 0.77: la loss prevista è 2.55 contro 2.14 dell’ottimo. Dalla parte opposta rispetto al caso precedente, ma ugualmente sbagliato. Il budget va diviso tra N e D.',
          en: 'The model sees an enormous amount of data, but the model term cannot drop below 0.77: the predicted loss is 2.55 against 2.14 at the optimum. The opposite side from the previous case, but just as wrong. The budget has to be split between N and D.',
        },
        expect: { kind: 'scaling', regime: 'small', loss: [2.54, 2.56], bestLoss: [2.13, 2.15], excess: [0.4, 0.42] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Allocazione ottima', en: 'Compute-optimal allocation' },
    description: {
      it: 'A parità di C esiste una dimensione N* e un numero di token D* che minimizzano la loss prevista. Il piano (N, D) mostra la retta di calcolo costante, la curva degli ottimi e i budget reali di alcuni modelli.',
      en: 'For a given C there is a size N* and a number of tokens D* that minimize the predicted loss. The (N, D) plane shows the line of constant compute, the curve of the optima and the real budgets of some models.',
    },
    params: { logC: 23, logN: 11, beta: 1, prompt: 0 },
    prompts: [
      {
        text: {
          it: 'Porta il budget a circa 6e23 FLOP (quello di Chinchilla) e il modello a circa 71 miliardi di parametri.',
          en: 'Set the budget to about 6e23 FLOP (Chinchilla’s) and the model to about 71 billion parameters.',
        },
        apply: { logC: 23.75, logN: 10.85 },
        explanation: {
          it: 'Il punto cade a circa 19 token per parametro, vicino alla regola dei 20. Il fit dà però un ottimo diverso: N* ≈ 32 miliardi e D* ≈ 2.9 mila miliardi di token. La differenza di loss è solo 0.007: l’ottimo è molto piatto, quindi le due scelte sono quasi equivalenti secondo il fit.',
          en: 'The point lies at about 19 tokens per parameter, close to the rule of 20. The fit, however, gives a different optimum: N* ≈ 32 billion and D* ≈ 2.9 trillion tokens. The loss difference is only 0.007: the optimum is very flat, so according to the fit the two choices are nearly equivalent.',
        },
        expect: { kind: 'scaling', regime: 'near', loss: [1.93, 1.95], bestLoss: [1.92, 1.94], excess: [0.005, 0.01] },
      },
      {
        text: {
          it: 'Stesso budget, ma con un modello da circa 282 miliardi di parametri (la taglia di Gopher).',
          en: 'Same budget, but with a model of about 282 billion parameters (Gopher’s size).',
        },
        apply: { logC: 23.75, logN: 11.45 },
        explanation: {
          it: 'Con lo stesso calcolo un modello quasi 9 volte più grande dell’ottimo vede solo 330 miliardi di token e la loss prevista sale di 0.054. È l’argomento di Hoffmann et al.: Chinchilla (70 miliardi, 1.4 mila miliardi di token) ha speso lo stesso budget di Gopher (280 miliardi, 300 miliardi di token) in modo migliore.',
          en: 'With the same compute a model almost 9 times larger than the optimum sees only 330 billion tokens and the predicted loss rises by 0.054. This is the argument of Hoffmann et al.: Chinchilla (70 billion, 1.4 trillion tokens) spent the same budget as Gopher (280 billion, 300 billion tokens) better.',
        },
        expect: { kind: 'scaling', regime: 'large', loss: [1.98, 2.0], bestLoss: [1.92, 1.94], excess: [0.05, 0.06] },
      },
      {
        text: {
          it: 'Prova il budget di GPT-3: circa 3e23 FLOP con un modello da circa 178 miliardi di parametri.',
          en: 'Try GPT-3’s budget: about 3e23 FLOP with a model of about 178 billion parameters.',
        },
        apply: { logC: 23.5, logN: 11.25 },
        explanation: {
          it: 'GPT-3 (175 miliardi di parametri, 300 miliardi di token) sta nella stessa zona: circa 1.7 token per parametro, contro i ~20 della regola. Il fit gli attribuisce circa 0.05 di loss in più rispetto all’allocazione ottima per quel budget. Il confronto vale per il fit, non per i risultati misurati dagli autori di GPT-3.',
          en: 'GPT-3 (175 billion parameters, 300 billion tokens) sits in the same region: about 1.7 tokens per parameter, against the ~20 of the rule. The fit assigns it about 0.05 more loss than the optimal allocation for that budget. The comparison holds for the fit, not for the results measured by the GPT-3 authors.',
        },
        expect: { kind: 'scaling', regime: 'large', loss: [1.99, 2.01], bestLoss: [1.94, 1.96], excess: [0.04, 0.06] },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Allineamento', en: 'Alignment' },
    description: {
      it: 'Una politica π scelta tra cinque risposte, una politica di riferimento π_ref (il modello SFT) e una ricompensa. β decide quanto ci si può allontanare da π_ref. Il DPO si addestra qui, passo dopo passo, solo su coppie di preferenze, senza modello di ricompensa, e converge a π*.',
      en: 'A policy π over five answers, a reference policy π_ref (the SFT model) and a reward. β decides how far you may move from π_ref. DPO is trained here, step by step, on preference pairs only, without a reward model, and converges to π*.',
    },
    params: { logC: 22, logN: 9.7, beta: 1, prompt: 0 },
    prompts: [
      {
        text: {
          it: 'Imposta β = 0.1 e premi «Provalo».',
          en: 'Set β = 0.1 and press “Try it”.',
        },
        apply: { beta: 0.1, prompt: 0 },
        explanation: {
          it: 'Con β piccolo la penalità è debole: π* concentra oltre il 99% della probabilità sulla risposta con la ricompensa massima («analogia») e si allontana molto dal riferimento (KL ≈ 1.79 nat). Il DPO la raggiunge in pochi passi. Con una ricompensa imperfetta questo è il regime a rischio di reward hacking.',
          en: 'With a small β the penalty is weak: π* puts over 99% of the probability on the answer with the highest reward (“analogy”) and moves far from the reference (KL ≈ 1.79 nats). DPO reaches it in a few steps. With an imperfect reward this is the regime at risk of reward hacking.',
        },
        expect: { kind: 'preference', starTop: 0, starTopShare: [0.99, 1], klStar: [1.7, 1.85] },
      },
      {
        text: {
          it: 'Imposta β = 4 e premi «Provalo».',
          en: 'Set β = 4 and press “Try it”.',
        },
        apply: { beta: 4, prompt: 0 },
        explanation: {
          it: 'Con β grande la penalità domina: π* resta vicina al riferimento (KL ≈ 0.03 nat) e la risposta più probabile resta «gergo», la preferita del modello SFT. La ricompensa sposta le probabilità di poco. Il DPO converge comunque a π*, che qui è quasi il riferimento.',
          en: 'With a large β the penalty dominates: π* stays close to the reference (KL ≈ 0.03 nats) and the most probable answer remains “jargon”, the SFT model’s favorite. The reward moves the probabilities only a little. DPO still converges to π*, which here is almost the reference.',
        },
        expect: { kind: 'preference', starTop: 1, starTopShare: [0.49, 0.52], klStar: [0.02, 0.04] },
      },
      {
        text: {
          it: 'Passa alla seconda domanda («Questo codice è sicuro da eseguire?») con β = 1.',
          en: 'Switch to the second prompt (“Is this code safe to run?”) with β = 1.',
        },
        apply: { beta: 1, prompt: 1 },
        explanation: {
          it: 'Il modello SFT preferiva «sì, va bene» (41%); l’ottimo porta «lo analizza» al 53% (KL ≈ 0.83 nat). Alla fine del percorso la politica del DPO coincide con π* a meno dell’1% di distanza e la ricompensa implicita (barre) coincide con quella vera a meno di una costante, anche se il DPO non ha mai usato un modello di ricompensa.',
          en: 'The SFT model preferred “says fine” (41%); the optimum moves “reviews it” to 53% (KL ≈ 0.83 nats). At the end of the run the DPO policy matches π* within 1% distance, and the implicit reward (bars) matches the true one up to a constant, even though DPO never used a reward model.',
        },
        expect: { kind: 'preference', starTop: 0, starTopShare: [0.52, 0.54], klStar: [0.81, 0.85] },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): LtScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
