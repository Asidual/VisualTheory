import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';

export interface WarpParams {
  /** Which saved training epoch is shown: the very first one (random weights) or the last one. */
  frame: 'first' | 'last';
  /** Stage of the forward pass: 0 = input, odd = linear step, even = after tanh. */
  stage: number;
  /** Replace tanh by the identity (same weights): the network collapses to one linear map. */
  linear: boolean;
}

/** A fact that a guided prompt announces; checked by scenarios.test.ts against the three JSON files. */
export type WarpCheck =
  | { kind: 'accuracy'; frame: 'first' | 'last'; set: 'train' | 'val'; min?: number; max?: number }
  | { kind: 'baseline'; min?: number; max?: number }
  | { kind: 'bestLine'; frame: 'first' | 'last'; stage: number; min?: number; max?: number }
  | { kind: 'bestLineChange'; frame: 'first' | 'last'; from: number; to: number; maxAbs: number }
  | { kind: 'linearMode'; frame: 'first' | 'last'; max: number; approx?: number }
  | { kind: 'gridStraight'; frame: 'first' | 'last'; stage: number; straight: boolean };

export interface WarpPrompt extends GuidedPromptData<WarpParams> {
  expect: WarpCheck[];
}

export type WarpScenario = ScenarioData<WarpParams, WarpPrompt>;

export const STAGE_STEP = 0.05;

/** Highest stage of each scenario's network: 2 × the number of hidden layers (checked against the data in scenarios.test.ts). */
export const STAGE_MAX: Record<ScenarioId, number> = { easy: 2, medium: 2, hard: 6 };

export const scenarios: WarpScenario[] = [
  {
    id: 'easy',
    title: { it: 'Due gruppi già separabili', en: 'Two groups already separable' },
    description: {
      it: 'Due nuvole di punti che una retta separa già: la rete ha solo bisogno di imparare dove tracciarla. Il piano viene piegato poco. Il cursore "stadio" mostra la griglia dell’ingresso trasformarsi passo dopo passo; il player delle epoche mostra come i pesi cambiano durante l’addestramento (dati precalcolati).',
      en: 'Two clouds of points that a line already separates: the network only has to learn where to draw it. The plane is bent very little. The "stage" slider shows the input grid being transformed step by step; the epoch player shows how the weights change during training (precomputed data).',
    },
    params: { frame: 'last', stage: 2, linear: false },
    prompts: [
      {
        text: {
          it: 'Vai all’epoca 0 (pesi casuali) e allo stadio 0.',
          en: 'Go to epoch 0 (random weights) and stage 0.',
        },
        apply: { frame: 'first', stage: 0 },
        explanation: {
          it: 'Prima dell’addestramento i pesi sono casuali e la rete indovina circa metà dei punti (49% sul training): il confine passa a caso. Lo stadio 0 è sempre lo stesso, i dati originali; cambia soltanto la linea di decisione.',
          en: 'Before training the weights are random and the network gets about half of the points right (49% on the training set): the boundary runs at random. Stage 0 is always the same, the original data; only the decision line changes.',
        },
        expect: [{ kind: 'accuracy', frame: 'first', set: 'train', min: 0.4, max: 0.6 }],
      },
      {
        text: {
          it: 'Passa all’ultima epoca e porta lo stadio a 2, dopo la tanh.',
          en: 'Switch to the last epoch and set the stage to 2, after the tanh.',
        },
        apply: { frame: 'last', stage: 2 },
        explanation: {
          it: 'Dopo l’addestramento la rete classifica correttamente tutti i punti di training. Qui la deformazione serve a poco: una retta sola, sull’ingresso, sarebbe bastata (100% anche per la migliore retta). Quando il problema è già lineare, la rete ha un solo compito, ruotare e spostare il confine.',
          en: 'After training the network classifies every training point correctly. The warp helps little here: a single line on the input would have sufficed (100% also for the best line). When the problem is already linear, the network has just one job, rotating and moving the boundary.',
        },
        expect: [
          { kind: 'accuracy', frame: 'last', set: 'train', min: 0.99 },
          { kind: 'baseline', min: 0.99 },
        ],
      },
      {
        text: {
          it: 'Porta lo stadio a 1 (solo trasformazione lineare) e guarda la griglia, poi a 2.',
          en: 'Set the stage to 1 (linear step only) and look at the grid, then at 2.',
        },
        apply: { frame: 'last', stage: 1 },
        explanation: {
          it: 'Allo stadio 1 la griglia è ancora fatta di rette: una trasformazione lineare (affine) ruota, stira e sposta ma non piega, quindi le linee restano rette e le parallele restano parallele. Allo stadio 2 la tanh comprime i valori in (−1, 1) e le linee si incurvano: è la non linearità a deformare davvero lo spazio.',
          en: 'At stage 1 the grid is still made of straight lines: a linear (affine) map rotates, stretches and shifts but does not bend, so lines stay straight and parallels stay parallel. At stage 2 the tanh squeezes values into (−1, 1) and the lines curve: it is the non-linearity that really warps space.',
        },
        expect: [
          { kind: 'gridStraight', frame: 'last', stage: 1, straight: true },
          { kind: 'gridStraight', frame: 'last', stage: 2, straight: false },
        ],
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'XOR: quattro gruppi', en: 'XOR: four groups' },
    description: {
      it: 'Gli stessi punti di XOR dell’esercizio sul percettrone, ora come quattro nuvole. Nessuna retta li separa, ma una rete con due neuroni nascosti sì: piega il piano finché le due classi finiscono ai lati opposti di una retta.',
      en: 'The same XOR points as in the perceptron lesson, now as four clouds. No line separates them, but a network with two hidden neurons does: it folds the plane until the two classes end up on opposite sides of a line.',
    },
    params: { frame: 'last', stage: 2, linear: false },
    prompts: [
      {
        text: {
          it: 'Guarda i dati originali: allo stadio 0, quanto bene può fare una sola retta?',
          en: 'Look at the original data: at stage 0, how well can a single line do?',
        },
        apply: { frame: 'last', stage: 0 },
        explanation: {
          it: 'Al massimo il 75.5% (riga "migliore retta" nei valori): è il limite di XOR, lo stesso del percettrone. La rete addestrata invece arriva al 100% sul training e al 98% sulla validazione.',
          en: 'At most 75.5% ("best line" row in the values): it is the XOR limit, the same as for the perceptron. The trained network instead reaches 100% on training and 98% on validation.',
        },
        expect: [
          { kind: 'baseline', max: 0.8 },
          { kind: 'accuracy', frame: 'last', set: 'train', min: 0.99 },
          { kind: 'accuracy', frame: 'last', set: 'val', min: 0.95 },
        ],
      },
      {
        text: {
          it: 'Porta lo stadio a 1: il passo lineare cambia la migliore retta?',
          en: 'Set the stage to 1: does the linear step change the best line?',
        },
        apply: { frame: 'last', stage: 1 },
        explanation: {
          it: 'No: resta intorno al 75%. Un passo lineare invertibile ruota e stira il piano, ma una retta si trasforma in una retta, e due insiemi separabili restano separabili e viceversa. Da soli, gli strati lineari non possono risolvere XOR.',
          en: 'No: it stays around 75%. An invertible linear step rotates and stretches the plane, but a line maps to a line, and two sets that are separable stay separable and vice versa. Linear layers alone cannot solve XOR.',
        },
        expect: [{ kind: 'bestLineChange', frame: 'last', from: 0, to: 1, maxAbs: 0.02 }],
      },
      {
        text: {
          it: 'Porta lo stadio a 2, dopo la tanh.',
          en: 'Set the stage to 2, after the tanh.',
        },
        apply: { frame: 'last', stage: 2 },
        explanation: {
          it: 'Ora le due classi stanno ai lati opposti di una retta: la migliore retta arriva al 100%. La tanh ha piegato lo spazio quel tanto che basta, e l’ultimo neurone (il confine) fa il resto con una retta nello spazio trasformato.',
          en: 'Now the two classes are on opposite sides of a line: the best line reaches 100%. The tanh folded space just enough, and the last neuron (the boundary) does the rest with a line in the transformed space.',
        },
        expect: [{ kind: 'bestLine', frame: 'last', stage: 2, min: 0.99 }],
      },
      {
        text: {
          it: 'Attiva "Senza tanh" (stessi pesi, attivazione = identità).',
          en: 'Turn on "No tanh" (same weights, activation = identity).',
        },
        apply: { frame: 'last', stage: 2, linear: true },
        explanation: {
          it: 'La griglia resta una griglia e l’accuratezza crolla a circa il 51%: senza non linearità la rete è un’unica trasformazione lineare, quindi un classificatore a retta, e per XOR il tetto è 75.5%. Gli strati si fondono in una sola matrice (lezione 1.2, Passo 6).',
          en: 'The grid stays a grid and the accuracy drops to about 51%: without non-linearity the network is a single linear map, hence a line classifier, and for XOR the ceiling is 75.5%. The layers merge into one matrix (lesson 1.2, Step 6).',
        },
        expect: [{ kind: 'linearMode', frame: 'last', max: 0.8, approx: 0.51 }],
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Due spirali intrecciate', en: 'Two intertwined spirals' },
    description: {
      it: 'Due spirali a un giro, ciascuna di una classe. Una rete con tre strati nascosti da due neuroni "srotola" lo spazio in tre passi: ogni strato (trasformazione lineare e tanh) allontana un po’ di più le braccia, finché una sola retta le separa. Usa il cursore di stadio da 0 a 6.',
      en: 'Two single-turn spirals, one per class. A network with three hidden layers of two neurons "unrolls" the space in three steps: each layer (linear map and tanh) pulls the arms a bit further apart, until a single line separates them. Use the stage slider from 0 to 6.',
    },
    params: { frame: 'last', stage: 6, linear: false },
    prompts: [
      {
        text: {
          it: 'Guarda i dati originali allo stadio 0: quanto può fare una sola retta?',
          en: 'Look at the original data at stage 0: how much can a single line do?',
        },
        apply: { frame: 'last', stage: 0 },
        explanation: {
          it: 'Al massimo l’82.5% sul training: le braccia della spirale si avvolgono e nessuna retta le separa. La rete addestrata arriva al 100% sul training e al 97.5% sulla validazione.',
          en: 'At most 82.5% on training: the spiral arms wind around each other and no line separates them. The trained network reaches 100% on training and 97.5% on validation.',
        },
        expect: [
          { kind: 'baseline', max: 0.85 },
          { kind: 'accuracy', frame: 'last', set: 'train', min: 0.99 },
          { kind: 'accuracy', frame: 'last', set: 'val', min: 0.95 },
        ],
      },
      {
        text: {
          it: 'Porta lo stadio a 2: il primo strato tanh ha già srotolato le braccia?',
          en: 'Set the stage to 2: has the first tanh layer already unrolled the arms?',
        },
        apply: { frame: 'last', stage: 2 },
        explanation: {
          it: 'Dopo il primo strato la migliore retta sale dall’82% a circa il 99%: gran parte del lavoro è già fatto. Gli strati successivi rifiniscono (stadio 4: 100%). Ogni passo ripete lo stesso schema, trasformazione lineare e tanh, applicato a una forma già semplificata.',
          en: 'After the first layer the best line rises from 82% to about 99%: most of the work is already done. The next layers refine it (stage 4: 100%). Each step repeats the same pattern, linear map and tanh, applied to an already simplified shape.',
        },
        expect: [
          { kind: 'bestLine', frame: 'last', stage: 2, min: 0.95 },
          { kind: 'bestLine', frame: 'last', stage: 4, min: 0.99 },
        ],
      },
      {
        text: {
          it: 'Torna all’epoca 0 (pesi casuali) e porta lo stadio a 6.',
          en: 'Go back to epoch 0 (random weights) and set the stage to 6.',
        },
        apply: { frame: 'first', stage: 6 },
        explanation: {
          it: 'Con i pesi casuali la deformazione non separa niente: nello spazio finale la migliore retta fa solo il 76%, perfino peggio dei dati originali (82.5%). È l’addestramento che sceglie come piegare lo spazio, non la sola architettura.',
          en: 'With random weights the warp separates nothing: in the final space the best line gets only 76%, even worse than the original data (82.5%). It is training that chooses how to fold space, not the architecture alone.',
        },
        expect: [{ kind: 'bestLine', frame: 'first', stage: 6, max: 0.8 }],
      },
      {
        text: {
          it: 'Ultima epoca, stadio 6, e attiva "Senza tanh".',
          en: 'Last epoch, stage 6, and turn on "No tanh".',
        },
        apply: { frame: 'last', stage: 6, linear: true },
        explanation: {
          it: 'Con le stesse tre trasformazioni lineari ma senza tanh la rete diventa una sola mappa lineare: l’accuratezza è circa il 48%, sotto il tetto dell’82.5% di una retta e vicina al livello del caso. Tre strati senza non linearità non fanno meglio di uno.',
          en: 'With the same three linear maps but no tanh the network becomes a single linear map: accuracy is about 48%, below the 82.5% ceiling of a line and close to chance level. Three layers without non-linearity do no better than one.',
        },
        expect: [{ kind: 'linearMode', frame: 'last', max: 0.825, approx: 0.48 }],
      },
    ],
  },
];

export function getScenario(id: ScenarioId): WarpScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
