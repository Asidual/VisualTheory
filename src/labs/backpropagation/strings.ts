import type { Lang, LangText } from '../../i18n';
import type { Op } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Slider label of a leaf. */
export function leafLabel(id: string): LangText {
  const known: Record<string, LangText> = {
    w: { it: 'Peso w', en: 'Weight w' },
    b: { it: 'Bias b', en: 'Bias b' },
    x: { it: 'Ingresso x', en: 'Input x' },
    x1: { it: 'Ingresso x₁', en: 'Input x₁' },
    x2: { it: 'Ingresso x₂', en: 'Input x₂' },
    y: { it: 'Valore vero y', en: 'True value y' },
  };
  return known[id] ?? { it: id, en: id };
}

export const strings = {
  eta: { it: 'Learning rate η', en: 'Learning rate η' },
  controlsTitle: { it: 'Valori del grafo', en: 'Graph values' },
  paramsTitle: { it: 'Parametri (si allenano)', en: 'Parameters (trainable)' },
  dataTitle: { it: 'Dati (fissi)', en: 'Data (fixed)' },
  stepTitle: { it: 'Cosa sta succedendo', en: 'What is happening' },
  readoutTitle: { it: 'Valori e gradienti', en: 'Values and gradients' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  checkTitle: { it: 'Verifica numerica del gradiente', en: 'Numerical gradient check' },
  historyTitle: { it: 'Loss dopo ogni aggiornamento', en: 'Loss after each update' },
  historyX: { it: 'aggiornamenti', en: 'updates' },
  historyY: { it: 'loss L', en: 'loss L' },
  historyAria: {
    it: 'Grafico della loss L dopo ogni aggiornamento dei parametri.',
    en: 'Chart of the loss L after each parameter update.',
  },

  runForward: { it: 'Esegui tutto il forward', en: 'Run the whole forward pass' },
  runBackward: { it: 'Esegui tutto il backward', en: 'Run the whole backward pass' },
  update: { it: 'Aggiorna i parametri', en: 'Update parameters' },
  updateHint: {
    it: 'θ ← θ − η ∂L/∂θ: disponibile quando il backward è completo.',
    en: 'θ ← θ − η ∂L/∂θ: available once the backward pass is complete.',
  },
  divergedTitle: { it: 'Divergenza', en: 'Divergence' },
  divergedText: {
    it: 'Con questo η l’aggiornamento farebbe esplodere i valori (oltre 10⁶): fermato, i parametri restano all’ultimo valore finito. Riduci η o cambia i valori.',
    en: 'With this η the update would blow the values up (beyond 10⁶): stopped, the parameters keep their last finite value. Lower η or change the values.',
  },
  updateCount: { it: 'Aggiornamenti eseguiti: {n}', en: 'Updates done: {n}' },

  // Step explanation
  explainStart: {
    it: 'Parti dai valori dei nodi in ingresso (le foglie). Premi «Avvia» o «Un passo»: il forward calcola un nodo alla volta, da sinistra a destra, e il backward torna indietro dalla loss.',
    en: 'You start from the values of the input nodes (the leaves). Press “Play” or “One step”: the forward pass computes one node at a time, left to right, and the backward pass then walks back from the loss.',
  },
  explainForwardTitle: { it: 'Forward, passo {k} di {n}: nodo {node}', en: 'Forward, step {k} of {n}: node {node}' },
  explainForwardDone: {
    it: 'Forward completo: la loss vale L = {loss}. Ora il backward parte da L con gradiente 1 e torna indietro, un nodo alla volta.',
    en: 'Forward pass complete: the loss is L = {loss}. Now the backward pass starts from L with gradient 1 and walks back, one node at a time.',
  },
  explainSeedTitle: { it: 'Backward, passo 1 di {n}: il seme', en: 'Backward, step 1 of {n}: the seed' },
  explainSeed: {
    it: 'La loss rispetto a sé stessa: ∂L/∂L = 1. È da qui che parte la catena di moltiplicazioni.',
    en: 'The loss with respect to itself: ∂L/∂L = 1. This is where the chain of multiplications starts.',
  },
  explainBackwardTitle: { it: 'Backward, passo {k} di {n}: nodo {node}', en: 'Backward, step {k} of {n}: node {node}' },
  explainUpstream: {
    it: 'Il gradiente che arriva al nodo {node} è definitivo: ∂L/∂{node} = {value}. Ora lo si manda a ciascun ingresso, moltiplicato per la derivata locale.',
    en: 'The gradient arriving at node {node} is final: ∂L/∂{node} = {value}. Now it is sent to each input, multiplied by the local derivative.',
  },
  explainAccumulate: {
    it: 'Attenzione: {input} ha già ricevuto {before} da un altro cammino. Il nuovo contributo si somma (+=): {before} + {product} = {after}.',
    en: 'Notice: {input} already received {before} from another path. The new contribution is added (+=): {before} + {product} = {after}.',
  },
  explainDone: {
    it: 'Backward completo. Ogni foglia ha il suo ∂L/∂·; confrontali con le differenze finite nella tabella qui sotto. Ora puoi aggiornare i parametri.',
    en: 'Backward pass complete. Every leaf has its ∂L/∂·; compare them with the finite differences in the table below. You can now update the parameters.',
  },

  // Graph and tables
  graphAria: {
    it: 'Grafo computazionale di {tex}. Calcolati {f} nodi su {fn} nel forward; {b} passi su {bn} nel backward. Il contenuto di ogni nodo è nella tabella dei nodi.',
    en: 'Computational graph of {tex}. {f} of {fn} nodes computed in the forward pass; {b} of {bn} backward steps done. The content of every node is in the node table.',
  },
  previewAria: {
    it: 'Grafo computazionale di L = (w·x + b − y)². Passo {k} di {n}.',
    en: 'Computational graph of L = (w·x + b − y)². Step {k} of {n}.',
  },
  tableSummary: { it: 'Tabella dei nodi', en: 'Node table' },
  tableNode: { it: 'Nodo', en: 'Node' },
  tableOp: { it: 'Operazione', en: 'Operation' },
  tableValue: { it: 'Valore', en: 'Value' },
  tableGrad: { it: '∂L/∂nodo', en: '∂L/∂node' },
  checkLeaf: { it: 'Foglia', en: 'Leaf' },
  checkBackprop: { it: 'Backprop', en: 'Backprop' },
  checkNumeric: { it: 'Differenza finita', en: 'Finite difference' },
  checkGap: { it: 'Scarto', en: 'Gap' },
  checkPending: {
    it: 'Completa il backward per confrontare i gradienti con le differenze finite.',
    en: 'Finish the backward pass to compare the gradients with finite differences.',
  },
  notYet: { it: '–', en: '–' },
  opName: {
    leaf: { it: 'ingresso', en: 'input' },
    add: { it: 'somma', en: 'sum' },
    sub: { it: 'differenza', en: 'difference' },
    mul: { it: 'prodotto', en: 'product' },
    tanh: { it: 'tanh', en: 'tanh' },
    square: { it: 'quadrato', en: 'square' },
  } satisfies Record<Op, LangText>,

  // Legend
  legendData: { it: 'Dato fisso (x, y)', en: 'Fixed data (x, y)' },
  legendParam: { it: 'Parametro allenabile (w, b)', en: 'Trainable parameter (w, b)' },
  legendOp: { it: 'Operazione', en: 'Operation' },
  legendForward: { it: 'Nodo appena calcolato (forward)', en: 'Node just computed (forward)' },
  legendBackward: { it: 'Nodo che sta propagando il gradiente (backward)', en: 'Node propagating its gradient (backward)' },
  legendEdge: { it: 'Derivata locale sull’arco (dopo il backward)', en: 'Local derivative on the edge (after the backward pass)' },
  howToRead: {
    it: 'Ogni riquadro è una variabile: in alto il nome (e l’operazione che la produce), poi il valore calcolato dal forward e, in colore, il gradiente ∂L/∂nodo trovato dal backward. Le frecce vanno dagli ingressi al nodo che li usa. Nel backward, il gradiente di un nodo viene moltiplicato per la derivata locale scritta sull’arco e sommato al gradiente dell’ingresso. Un nodo con due frecce in uscita riceve due contributi che si sommano. Se un gradiente è zero, la catena di moltiplicazioni lo ha spento da qualche parte a valle.',
    en: 'Each box is a variable: its name on top (and the operation that produces it), then the value computed by the forward pass and, in color, the gradient ∂L/∂node found by the backward pass. Arrows go from the inputs to the node that uses them. In the backward pass, a node’s gradient is multiplied by the local derivative written on the edge and added to the gradient of the input. A node with two outgoing arrows receives two contributions that add up. If a gradient is zero, the chain of multiplications switched it off somewhere downstream.',
  },
  previewHint: {
    it: 'Cambia w: il forward ricalcola i valori, il backward riporta indietro i gradienti. Guarda come ∂L/∂w nasce dalla loss e arriva al peso.',
    en: 'Change w: the forward pass recomputes the values and the backward pass carries the gradients back. Watch ∂L/∂w being born at the loss and reaching the weight.',
  },
  statusPhase: {
    start: { it: 'Foglie impostate', en: 'Leaves set' },
    forward: { it: 'Forward in corso', en: 'Forward in progress' },
    'forward-done': { it: 'Forward completo', en: 'Forward complete' },
    backward: { it: 'Backward in corso', en: 'Backward in progress' },
    done: { it: 'Backward completo', en: 'Backward complete' },
  },
} as const;
