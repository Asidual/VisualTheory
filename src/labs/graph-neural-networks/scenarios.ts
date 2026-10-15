import type { LangText } from '../../i18n';
import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { GcnParams } from './gcn';
import type { PairId, ReadoutKind } from './depth';
import type { PassParams } from './passing';

export type { PassParams, GcnParams };

/** Hard scenario: the depth of the oversmoothing picture, the pair for the 1-WL test and the permutation test. */
export interface HardParams {
  /** Number of propagation layers k in Âᵏx, 0…64. */
  depth: number;
  pair: PairId;
  /** Rounds of colour refinement shown, 0…3. */
  wlRounds: number;
  readout: ReadoutKind;
  /** How many times "shuffle the node order" has been pressed (0 = original order). */
  shuffles: number;
}

export const SOURCE_RANGE = { min: 0, max: 33 } as const;
export const DEPTH_RANGE = { min: 0, max: 64 } as const;

export const passScenario: ScenarioData<PassParams> = {
  id: 'easy',
  title: { it: 'Passaggio di messaggi', en: 'Message passing' },
  description: {
    it: 'Il club di karate di Zachary: 34 persone e 78 amicizie. Il valore 1 parte da un solo nodo e a ogni round ogni nodo ricalcola il proprio valore combinando quelli dei vicini. Premi Un passo e guarda i colori diffondersi; il contorno spesso segna i nodi che il nodo osservato può «sentire» in k round.',
    en: 'Zachary’s karate club: 34 people and 78 friendships. The value 1 starts on a single node and at every round each node recomputes its own value by combining those of its neighbors. Press One step and watch the colors spread; the thick outline marks the nodes that the observed node can “hear” within k rounds.',
  },
  params: { source: 0, observed: 33, agg: 'mean', selfLoop: true, round: 2 },
  prompts: [
    {
      text: {
        it: 'Metti il segnale sul nodo 0 (il capo Mr. Hi), somma i messaggi e guarda il nodo 33 (l’altro capo) dopo un solo round. Il segnale lo ha già raggiunto?',
        en: 'Put the signal on node 0 (the leader Mr. Hi), sum the messages and look at node 33 (the other leader) after a single round. Has the signal reached it yet?',
      },
      apply: { source: 0, observed: 33, agg: 'sum', selfLoop: true, round: 1 },
      explanation: {
        it: 'No. Dopo un round il segnale ha raggiunto 17 nodi (lo 0 e i suoi 16 vicini), ma il nodo 33 legge ancora 0: 0 e 33 non sono amici, distano 2 archi. Premi Un passo una volta: al round 2 il nodo 33 legge 4, uno per ciascun cammino di lunghezza 2 (via i nodi 8, 13, 19 e 31). Dopo k round un nodo sente solo ciò che sta entro k archi da lui.',
        en: 'No. After one round the signal has reached 17 nodes (node 0 and its 16 neighbors), but node 33 still reads 0: 0 and 33 are not friends, they are 2 edges apart. Press One step once: at round 2 node 33 reads 4, one for each path of length 2 (through nodes 8, 13, 19 and 31). After k rounds a node only hears what lies within k edges of it.',
      },
    },
    {
      text: {
        it: 'Dal nodo 0, al round 3, passa da somma a massimo: confronta il valore che legge il nodo 33.',
        en: 'From node 0, at round 3, switch from sum to max: compare the value read by node 33.',
      },
      apply: { source: 0, observed: 33, agg: 'max', selfLoop: true, round: 3 },
      explanation: {
        it: 'Con il massimo ogni nodo raggiunto vale esattamente 1 (e il 33 legge 1): dice solo «il segnale è arrivato?». Con la somma, allo stesso round, il valore più grande è 85 e il 33 legge 26: conta i cammini. Con la media il valore più grande è circa 0.25 e il 33 legge circa 0.03: i valori si diluiscono.',
        en: 'With max every reached node is exactly 1 (and node 33 reads 1): it only says “did the signal arrive?”. With sum, at the same round, the largest value is 85 and node 33 reads 26: it counts paths. With mean the largest value is about 0.25 and node 33 reads about 0.03: the values get diluted.',
      },
    },
    {
      text: {
        it: 'Togli l’anello su sé stessi (self-loop), somma, osserva il nodo 0 dopo un round. Che cosa legge?',
        en: 'Turn the self-loop off, sum, and look at node 0 after one round. What does it read?',
      },
      apply: { source: 0, observed: 0, agg: 'sum', selfLoop: false, round: 1 },
      explanation: {
        it: 'Legge 0: senza self-loop un nodo combina solo i vicini, che all’inizio valevano 0, e dimentica il proprio valore. Il segnale è passato ai 16 vicini ma il nodo 0 lo ha perso. Con il self-loop acceso il nodo 0 legge 1. È il motivo per cui la GCN usa A + I invece di A.',
        en: 'It reads 0: without a self-loop a node only combines its neighbors, which were 0 at the start, and forgets its own value. The signal went to the 16 neighbors but node 0 lost it. With the self-loop on, node 0 reads 1. This is why the GCN uses A + I instead of A.',
      },
    },
    {
      text: {
        it: 'Metti il segnale sul nodo 11, che ha un solo amico (il nodo 0). Somma, osserva il nodo 33 al round 3.',
        en: 'Put the signal on node 11, which has a single friend (node 0). Sum, and observe node 33 at round 3.',
      },
      apply: { source: 11, observed: 33, agg: 'sum', selfLoop: true, round: 3 },
      explanation: {
        it: 'Il nodo 33 legge 4: il messaggio ha fatto 11 → 0 → (8, 13, 19 o 31) → 33, esattamente 3 archi. Il nodo 11 sta dentro il contorno spesso solo da questo round in poi: al round 2 il campo recettivo del 33 comprende 24 nodi e non lo include. Un GNN con 2 strati non potrebbe far dipendere il 33 dal nodo 11.',
        en: 'Node 33 reads 4: the message traveled 11 → 0 → (8, 13, 19 or 31) → 33, exactly 3 edges. Node 11 is inside the thick outline only from this round on: at round 2 the receptive field of node 33 has 24 nodes and does not include it. A 2-layer GNN could not make node 33 depend on node 11.',
      },
    },
  ],
};

export const gcnScenario: ScenarioData<GcnParams> = {
  id: 'medium',
  title: { it: 'Una GCN con due etichette', en: 'A GCN with two labels' },
  description: {
    it: 'Solo i due capi (nodi 0 e 33, quadrati) hanno un’etichetta. Una GCN a due strati impara a indovinare la fazione di tutti gli altri perché a ogni strato i nodi mescolano i vicini; un MLP che ignora gli archi non può farlo. Premi Avvia: 200 epoche di discesa del gradiente, addestrate qui nel browser.',
    en: 'Only the two leaders (nodes 0 and 33, squares) have a label. A 2-layer GCN learns to guess the faction of everyone else because at every layer the nodes mix their neighbors; an MLP that ignores the edges cannot. Press Play: 200 epochs of gradient descent, trained right here in the browser.',
  },
  params: { model: 'gcn', lr: 0.2 },
  prompts: [
    {
      text: {
        it: 'Addestra la GCN con η = 0.5 per tutte le 200 epoche. Quanti dei 32 nodi senza etichetta prevede bene?',
        en: 'Train the GCN with η = 0.5 for all 200 epochs. How many of the 32 unlabelled nodes does it get right?',
      },
      apply: { model: 'gcn', lr: 0.5 },
      explanation: {
        it: 'Quasi tutti: la precisione sui nodi senza etichetta è circa il 97% (31 su 32), con sole due etichette. La loss sui due nodi etichettati scende sotto 0.01. L’unico nodo sbagliato, con il contorno spesso, è l’8: è amico di entrambi i capi (0 e 33), quindi riceve messaggi da tutte e due le fazioni.',
        en: 'Almost all of them: the accuracy on the unlabelled nodes is about 97% (31 out of 32), with just two labels. The loss on the two labelled nodes falls below 0.01. The only wrong node, with a thick outline, is node 8: it is a friend of both leaders (0 and 33), so it receives messages from both factions.',
      },
    },
    {
      text: {
        it: 'Passa al modello «MLP, senza archi» con lo stesso η = 0.5. La loss scende ancora?',
        en: 'Switch to “MLP, no edges” with the same η = 0.5. Does the loss still go down?',
      },
      apply: { model: 'mlp', lr: 0.5 },
      explanation: {
        it: 'Sì, la loss sui due nodi etichettati scende sotto 0.01, ma la precisione sugli altri resta intorno al 50%: indovina a caso. Con feature one-hot e senza archi, la riga di pesi di un nodo senza etichetta non riceve mai gradiente: il modello ha memorizzato i due capi e non sa nulla del resto.',
        en: 'Yes, the loss on the two labelled nodes falls below 0.01, but the accuracy on the others stays around 50%: it is guessing. With one-hot features and no edges, the weight row of an unlabelled node never receives a gradient: the model memorized the two leaders and knows nothing about the rest.',
      },
    },
    {
      text: {
        it: 'Torna alla GCN e abbassa η a 0.02. Dopo 200 epoche la loss è bassa? E la precisione?',
        en: 'Go back to the GCN and lower η to 0.02. After 200 epochs is the loss low? And the accuracy?',
      },
      apply: { model: 'gcn', lr: 0.02 },
      explanation: {
        it: 'La loss è ancora alta, intorno a 0.6 (poco sotto ln 2 ≈ 0.69, il valore di chi dà 50% a entrambe le fazioni), perché i passi sono piccoli. Eppure la precisione è già alta, sopra il 90%: l’ordine delle probabilità è giusto prima che le probabilità siano sicure. Loss e precisione misurano cose diverse.',
        en: 'The loss is still high, around 0.6 (just under ln 2 ≈ 0.69, the value of a model that gives 50% to both factions), because the steps are small. Yet the accuracy is already high, above 90%: the ranking of the probabilities is right before the probabilities are confident. Loss and accuracy measure different things.',
      },
    },
  ],
};

export const hardScenario: ScenarioData<HardParams> = {
  id: 'hard',
  title: { it: 'Profondità ed espressività', en: 'Depth and expressivity' },
  description: {
    it: 'Tre limiti dei GNN. (1) Con troppi strati tutti i nodi diventano uguali (oversmoothing). (2) Con feature identiche, un GNN non distingue due grafi che il test di Weisfeiler-Leman non distingue. (3) La lettura a livello di grafo non deve dipendere dall’ordine in cui numeriamo i nodi.',
    en: 'Three limits of GNNs. (1) With too many layers all nodes become alike (oversmoothing). (2) With identical features, a GNN cannot tell apart two graphs that the Weisfeiler-Leman test cannot tell apart. (3) A graph-level readout must not depend on the order in which we number the nodes.',
  },
  params: { depth: 2, pair: 'cycles', wlRounds: 2, readout: 'sum', shuffles: 0 },
  prompts: [
    {
      text: {
        it: 'Porta la profondità a 64 strati. Che cosa succede ai colori e all’energia di Dirichlet?',
        en: 'Set the depth to 64 layers. What happens to the colors and to the Dirichlet energy?',
      },
      apply: { depth: 64 },
      explanation: {
        it: 'Tutti i nodi hanno lo stesso colore: la differenza media tra due nodi scende da circa 0.6 (k = 0) a circa 10⁻⁴ e l’energia di Dirichlet normalizzata da circa 0.7 a circa 10⁻⁷. L’informazione sui singoli nodi è sparita: Âᵏx converge a un vettore che non dipende più da x (a parte un numero).',
        en: 'All nodes have the same color: the mean difference between two nodes falls from about 0.6 (k = 0) to about 10⁻⁴ and the normalized Dirichlet energy from about 0.7 to about 10⁻⁷. The information about the individual nodes is gone: Âᵏx converges to a vector that no longer depends on x (apart from one number).',
      },
    },
    {
      text: {
        it: 'Con profondità 4 il grafo è già molto più liscio di quello di partenza. Di quanto è scesa la differenza media tra due nodi?',
        en: 'At depth 4 the graph is already much smoother than the starting one. By how much has the mean difference between two nodes dropped?',
      },
      apply: { depth: 4 },
      explanation: {
        it: 'Da circa 0.58 a circa 0.09: oltre cinque volte meno, dopo soli 4 strati. Per questo le GCN usate in pratica hanno 2 o 3 strati (Kipf e Welling) e non decine.',
        en: 'From about 0.58 to about 0.09: more than five times smaller, after just 4 layers. This is why GCNs used in practice have 2 or 3 layers (Kipf and Welling) and not dozens.',
      },
    },
    {
      text: {
        it: 'Scegli «due triangoli / esagono» e 3 round di raffinamento. Il test 1-WL li distingue? E la rete giocattolo?',
        en: 'Choose “two triangles / hexagon” and 3 refinement rounds. Does the 1-WL test tell them apart? And the toy network?',
      },
      apply: { pair: 'cycles', wlRounds: 3 },
      explanation: {
        it: 'No, né l’uno né l’altra. Ogni nodo ha esattamente 2 vicini in entrambi i grafi, quindi a ogni round tutti i 6 nodi hanno lo stesso colore e gli istogrammi coincidono; la rete giocattolo produce lo stesso numero (0.934) per i due grafi. Eppure i grafi sono diversi: uno è connesso, l’altro no.',
        en: 'No, neither of them does. Every node has exactly 2 neighbors in both graphs, so at each round all 6 nodes have the same color and the histograms coincide; the toy network outputs the same number (0.934) for both graphs. Yet the graphs are different: one is connected, the other is not.',
      },
    },
    {
      text: {
        it: 'Scegli «cammino / stella» e 1 round di raffinamento. Qui il test 1-WL distingue i due grafi?',
        en: 'Choose “path / star” and 1 refinement round. Does the 1-WL test tell these two graphs apart?',
      },
      apply: { pair: 'trees', wlRounds: 1 },
      explanation: {
        it: 'Sì, già al primo round: nel cammino ci sono 2 nodi con un vicino e 2 con due vicini, nella stella 3 nodi con un vicino e 1 con tre. Gli istogrammi dei colori sono diversi e la rete giocattolo dà due numeri diversi (circa 0.904 contro 0.891).',
        en: 'Yes, already at the first round: the path has 2 nodes with one neighbor and 2 with two neighbors, the star has 3 nodes with one neighbor and 1 with three. The color histograms differ and the toy network outputs two different numbers (about 0.904 versus 0.891).',
      },
    },
    {
      text: {
        it: 'Con la lettura «somma», rimescola l’ordine dei nodi (qui lo abbiamo già fatto una volta). L’uscita del grafo cambia?',
        en: 'With the “sum” readout, shuffle the order of the nodes (we have already done it once here). Does the graph output change?',
      },
      apply: { readout: 'sum', shuffles: 1 },
      explanation: {
        it: 'No: le tre componenti della lettura restano uguali, a parte errori di arrotondamento sotto 10⁻¹². Il nodo 0 ora sta nella riga 24, ma il suo vettore di uscita è lo stesso (equivarianza): lo strato è equivariante, la lettura a somma lo rende invariante.',
        en: 'No: the three components of the readout stay the same, apart from rounding errors below 10⁻¹². Node 0 now sits in row 24, but its output vector is the same (equivariance): the layer is equivariant, the sum readout makes it invariant.',
      },
    },
    {
      text: {
        it: 'Cambia la lettura in «concatena» con lo stesso rimescolamento. Che cosa succede?',
        en: 'Change the readout to “concatenate” with the same shuffle. What happens?',
      },
      apply: { readout: 'flatten', shuffles: 1 },
      explanation: {
        it: 'L’uscita cambia, e di molto (differenza massima sopra 0.5): scrivere i vettori dei nodi uno dopo l’altro dipende dall’ordine. Il primo numero non è più quello del nodo 0. Una lettura per un grafo deve usare un’operazione che non guarda l’ordine, come somma, media o massimo.',
        en: 'The output changes, and a lot (maximum difference above 0.5): writing the node vectors one after the other depends on the order. The first number is no longer the one of node 0. A graph readout must use an operation that does not look at the order, such as sum, mean or max.',
      },
    },
  ],
};

export const scenarios: { id: ScenarioId; title: LangText; description: LangText }[] = [passScenario, gcnScenario, hardScenario].map(
  ({ id, title, description }) => ({ id, title, description }),
);

export const scenarioPrompts: { easy: GuidedPromptData<PassParams>[]; medium: GuidedPromptData<GcnParams>[]; hard: GuidedPromptData<HardParams>[] } = {
  easy: passScenario.prompts,
  medium: gcnScenario.prompts,
  hard: hardScenario.prompts,
};

export function getScenarioMeta(id: ScenarioId) {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
