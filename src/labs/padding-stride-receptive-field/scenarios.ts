import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ConvConfig, Layer } from './model';

export type View = 'single' | 'stack';

export interface PsrParams {
  /** Which part of the lab is shown: one convolution on a grid, or a stack of layers on a 1D row. */
  view: View;
  /** The single convolution (n, k, p, s, d). */
  conv: ConvConfig;
  /** The stack: 2 to 5 layers, each with its own k, s, d ("same" padding). */
  layers: Layer[];
}

/** What a prompt promises will happen; checked by scenarios.test.ts. */
export type Claim =
  /** The single convolution has `value` output rows (and columns). */
  | { kind: 'size'; value: number }
  /** No window fits: the formula gives an output size <= 0. */
  | { kind: 'empty' }
  /** `lost` real pixel rows/columns fall after the last window, for an output of `size`. */
  | { kind: 'lost'; size: number; lost: number }
  /** Stack: receptive field r and jump of the last layer; `seen`/`holes` are for the middle output cell. */
  | { kind: 'field'; r: number; jump: number; seen?: number; holes?: number };

export interface PsrPrompt extends GuidedPromptData<PsrParams> {
  expect: Claim;
}

export type PsrScenario = ScenarioData<PsrParams, PsrPrompt>;

const conv = (n: number, k: number, p: number, s: number, d: number): ConvConfig => ({ n, k, p, s, d });
const layer = (k: number, s: number, d: number): Layer => ({ k, s, d });
const plain = (): Layer[] => [layer(3, 1, 1), layer(3, 1, 1), layer(3, 1, 1)];

export const scenarios: PsrScenario[] = [
  {
    id: 'easy',
    title: { it: 'Padding «same»', en: '“Same” padding' },
    description: {
      it: 'Un kernel 3 × 3 con un anello di zeri attorno all’ingresso: l’uscita ha la stessa dimensione. Cambia il padding e guarda la formula con i tuoi numeri.',
      en: 'A 3 × 3 kernel with a ring of zeros around the input: the output keeps the input size. Change the padding and watch the formula with your numbers.',
    },
    params: { view: 'single', conv: conv(6, 3, 1, 1, 1), layers: plain() },
    prompts: [
      {
        text: {
          it: 'Porta il padding p a 0 (padding «valid»), lasciando n = 6, k = 3, s = 1.',
          en: 'Set the padding p to 0 (“valid” padding), keeping n = 6, k = 3, s = 1.',
        },
        apply: { view: 'single', conv: conv(6, 3, 0, 1, 1) },
        explanation: {
          it: '(6 + 0 − 2 − 1) / 1 + 1 = 4: senza padding ogni convoluzione 3 × 3 toglie k − 1 = 2 righe e 2 colonne, e l’uscita è 4 × 4. Con p = 1 restava 6 × 6.',
          en: '(6 + 0 − 2 − 1) / 1 + 1 = 4: without padding every 3 × 3 convolution removes k − 1 = 2 rows and 2 columns, so the output is 4 × 4. With p = 1 it stayed 6 × 6.',
        },
        expect: { kind: 'size', value: 4 },
      },
      {
        text: {
          it: 'Passa a un kernel più grande: k = 5 con p = 2.',
          en: 'Switch to a larger kernel: k = 5 with p = 2.',
        },
        apply: { view: 'single', conv: conv(6, 5, 2, 1, 1) },
        explanation: {
          it: '(6 + 4 − 4 − 1) / 1 + 1 = 6. Per k dispari il padding «same» è p = (k − 1)/2: qui 2. L’anello di zeri è largo 2 e, sul bordo, la finestra 5 × 5 contiene più zeri che pixel veri.',
          en: '(6 + 4 − 4 − 1) / 1 + 1 = 6. For odd k the “same” padding is p = (k − 1)/2: here 2. The ring of zeros is 2 wide and, at the border, the 5 × 5 window holds more zeros than real pixels.',
        },
        expect: { kind: 'size', value: 6 },
      },
      {
        text: {
          it: 'Prova k = 7 con p = 0 su un ingresso 6 × 6: che cosa succede?',
          en: 'Try k = 7 with p = 0 on a 6 × 6 input: what happens?',
        },
        apply: { view: 'single', conv: conv(6, 7, 0, 1, 1) },
        explanation: {
          it: '(6 + 0 − 6 − 1) / 1 + 1 = 0: il kernel 7 × 7 è più grande dell’ingresso 6 × 6, nessuna finestra entra e l’uscita è vuota. Con p = 1 l’ingresso diventa 8 × 8 e l’uscita 2 × 2.',
          en: '(6 + 0 − 6 − 1) / 1 + 1 = 0: the 7 × 7 kernel is larger than the 6 × 6 input, no window fits and the output is empty. With p = 1 the input becomes 8 × 8 and the output 2 × 2.',
        },
        expect: { kind: 'empty' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Stride e campo recettivo', en: 'Stride and receptive field' },
    description: {
      it: 'Con stride 2 la finestra salta di due celle e l’uscita si dimezza. Poi passa alla pila di strati: uno stride all’inizio fa crescere più in fretta il campo recettivo.',
      en: 'With stride 2 the window jumps two cells and the output halves. Then switch to the layer stack: a stride early on makes the receptive field grow faster.',
    },
    params: { view: 'single', conv: conv(8, 3, 1, 1, 1), layers: plain() },
    prompts: [
      {
        text: {
          it: 'Metti lo stride s a 2 (n = 8, k = 3, p = 1).',
          en: 'Set the stride s to 2 (n = 8, k = 3, p = 1).',
        },
        apply: { view: 'single', conv: conv(8, 3, 1, 2, 1) },
        explanation: {
          it: '(8 + 2 − 2 − 1) / 2 = 3,5, arrotondato per difetto a 3, più 1 fa 4: l’uscita 4 × 4 è la metà dell’ingresso. L’ultima colonna di zeri non viene usata, ma nessun pixel vero va perso.',
          en: '(8 + 2 − 2 − 1) / 2 = 3.5, rounded down to 3, plus 1 gives 4: the 4 × 4 output is half the input. The last column of zeros is not used, but no real pixel is lost.',
        },
        expect: { kind: 'size', value: 4 },
      },
      {
        text: {
          it: 'Ora togli il padding: n = 8, k = 3, p = 0, s = 2.',
          en: 'Now remove the padding: n = 8, k = 3, p = 0, s = 2.',
        },
        apply: { view: 'single', conv: conv(8, 3, 0, 2, 1) },
        explanation: {
          it: '(8 − 2 − 1) / 2 = 2,5 → 2, più 1 fa 3. Le finestre partono dalle colonne 0, 2, 4 e arrivano fino alla 6: l’ultima colonna di pixel veri (la 7) non entra in nessuna finestra, e lo stesso vale per l’ultima riga. Le librerie arrotondano per difetto senza avvisare.',
          en: '(8 − 2 − 1) / 2 = 2.5 → 2, plus 1 gives 3. The windows start at columns 0, 2, 4 and reach column 6: the last column of real pixels (column 7) falls in no window, and the same holds for the last row. Libraries round down without warning.',
        },
        expect: { kind: 'lost', size: 3, lost: 1 },
      },
      {
        text: {
          it: 'Passa alla pila di strati e metti stride 2 nel primo strato (tre strati 3 × 3).',
          en: 'Switch to the layer stack and put stride 2 in the first layer (three 3 × 3 layers).',
        },
        apply: { view: 'stack', layers: [layer(3, 2, 1), layer(3, 1, 1), layer(3, 1, 1)] },
        explanation: {
          it: 'Il campo cresce 1 → 3 → 7 → 11 invece di 1 → 3 → 5 → 7. Dopo lo stride le celle distano j = 2 pixel, quindi ogni strato successivo aggiunge (k − 1)·d·j = 4 pixel invece di 2.',
          en: 'The field grows 1 → 3 → 7 → 11 instead of 1 → 3 → 5 → 7. After the stride, cells are j = 2 pixels apart, so every later layer adds (k − 1)·d·j = 4 pixels instead of 2.',
        },
        expect: { kind: 'field', r: 11, jump: 2, seen: 11, holes: 0 },
      },
      {
        text: {
          it: 'Sposta lo stride 2 sull’ultimo strato (stessi tre strati 3 × 3).',
          en: 'Move the stride 2 to the last layer (same three 3 × 3 layers).',
        },
        apply: { view: 'stack', layers: [layer(3, 1, 1), layer(3, 1, 1), layer(3, 2, 1)] },
        explanation: {
          it: 'Il campo resta 7: lo stride dell’ultimo strato non ingrandisce il suo stesso campo, perché agisce solo su ciò che viene dopo. Cambia il salto, che diventa 2: l’ordine degli strati conta.',
          en: 'The field stays 7: the stride of the last layer does not enlarge its own field, because it only acts on what comes after. The jump becomes 2: the order of the layers matters.',
        },
        expect: { kind: 'field', r: 7, jump: 2 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Dilatazione e buchi', en: 'Dilation and gridding' },
    description: {
      it: 'Tre strati 3 × 3 con gli stessi 27 pesi: la dilatazione allarga il campo recettivo senza aggiungere parametri, ma scelta male lascia buchi (effetto griglia).',
      en: 'Three 3 × 3 layers with the same 27 weights: dilation widens the receptive field without adding parameters, but chosen badly it leaves holes (gridding).',
    },
    params: { view: 'stack', conv: conv(6, 3, 1, 1, 1), layers: plain() },
    prompts: [
      {
        text: {
          it: 'Metti dilatazione 1, 2, 4 nei tre strati.',
          en: 'Set the dilations to 1, 2, 4 in the three layers.',
        },
        apply: { view: 'stack', layers: [layer(3, 1, 1), layer(3, 1, 2), layer(3, 1, 4)] },
        explanation: {
          it: 'r = 1 + 2·1 + 2·2 + 2·4 = 15 invece di 7, con gli stessi pesi. Le 15 celle comprese nel campo contribuiscono tutte: nessun buco, perché ogni strato riempie esattamente lo spazio lasciato dal precedente.',
          en: 'r = 1 + 2·1 + 2·2 + 2·4 = 15 instead of 7, with the same weights. All 15 cells inside the field contribute: no holes, because every layer fills exactly the gap left by the previous one.',
        },
        expect: { kind: 'field', r: 15, jump: 1, seen: 15, holes: 0 },
      },
      {
        text: {
          it: 'Ora dilatazione 2, 2, 2 in tutti e tre gli strati.',
          en: 'Now dilation 2, 2, 2 in all three layers.',
        },
        apply: { view: 'stack', layers: [layer(3, 1, 2), layer(3, 1, 2), layer(3, 1, 2)] },
        explanation: {
          it: 'r = 1 + 4 + 4 + 4 = 13, ma solo 7 delle 13 celle arrivano all’uscita: tutte hanno la stessa parità, e le altre 6 restano in mezzo senza essere viste. È l’effetto griglia (gridding).',
          en: 'r = 1 + 4 + 4 + 4 = 13, but only 7 of the 13 cells reach the output: they all share the same parity, and the other 6 stay in between, unseen. This is the gridding effect.',
        },
        expect: { kind: 'field', r: 13, jump: 1, seen: 7, holes: 6 },
      },
      {
        text: {
          it: 'Rimedia: dilatazione 2, 2, 1 (l’ultimo strato torna normale).',
          en: 'Fix it: dilation 2, 2, 1 (the last layer goes back to normal).',
        },
        apply: { view: 'stack', layers: [layer(3, 1, 2), layer(3, 1, 2), layer(3, 1, 1)] },
        explanation: {
          it: 'r = 1 + 4 + 4 + 2 = 11, e questa volta tutte le 11 celle contribuiscono: lo strato con d = 1 riempie i vuoti lasciati dai due precedenti. Campo un po’ più piccolo, ma senza buchi.',
          en: 'r = 1 + 4 + 4 + 2 = 11, and this time all 11 cells contribute: the d = 1 layer fills the gaps left by the two before it. A slightly smaller field, but no holes.',
        },
        expect: { kind: 'field', r: 11, jump: 1, seen: 11, holes: 0 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): PsrScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario ${id}`);
  return found;
}
