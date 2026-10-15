import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  dash: { it: '—', en: '—' },

  /* ---- preview ---- */
  previewSlider: { it: 'Round k di passaggio di messaggi', en: 'Message-passing round k' },
  previewHint: {
    it: 'Il valore 1 parte dal nodo 0. A ogni round ogni nodo fa la media dei vicini e di sé stesso: sposta il cursore e guarda i colori diffondersi sul club di karate (viola = 0, giallo = il massimo del round).',
    en: 'The value 1 starts at node 0. At every round each node averages its neighbors and itself: move the slider and watch the colors spread over the karate club (purple = 0, yellow = the maximum of the round).',
  },
  previewAria: {
    it: 'Club di karate di Zachary, 34 nodi. Round {k} di media dei vicini a partire dal nodo 0: {n} nodi hanno un valore diverso da zero.',
    en: 'Zachary’s karate club, 34 nodes. Round {k} of neighbor averaging starting from node 0: {n} nodes hold a non-zero value.',
  },

  /* ---- easy: message passing ---- */
  passGraphTitle: { it: 'Il club di karate: il segnale che si diffonde', en: 'The karate club: the signal spreading' },
  passAria: {
    it: 'Club di karate, round {k}, aggregazione {agg}, self-loop {loop}. Il segnale parte dal nodo {s}: {n} nodi hanno un valore diverso da zero; il nodo osservato {c} legge {v}; il suo campo recettivo comprende {f} nodi.',
    en: 'Karate club, round {k}, {agg} aggregation, self-loop {loop}. The signal starts at node {s}: {n} nodes hold a non-zero value; the observed node {c} reads {v}; its receptive field has {f} nodes.',
  },
  source: { it: 'Nodo con il segnale s', en: 'Signal node s' },
  observed: { it: 'Nodo osservato c', en: 'Observed node c' },
  aggregation: { it: 'Aggregazione dei messaggi', en: 'Message aggregation' },
  aggSum: { it: 'Somma', en: 'Sum' },
  aggMean: { it: 'Media', en: 'Mean' },
  aggMax: { it: 'Massimo', en: 'Max' },
  selfLoop: { it: 'Self-loop (il nodo ascolta anche sé stesso)', en: 'Self-loop (a node also hears itself)' },
  on: { it: 'Sì', en: 'On' },
  off: { it: 'No', en: 'Off' },
  passNote0: {
    it: 'Round 0: solo il nodo s vale 1, tutti gli altri 0. Premi Un passo per far girare un round.',
    en: 'Round 0: only node s is 1, all the others are 0. Press One step to run a round.',
  },
  passNoteDist: {
    it: 'Il nodo s dista {d} {ed} dal nodo c: servono almeno {d} round perché il segnale arrivi.',
    en: 'Node s is {d} {ed} away from node c: at least {d} {rd} needed for the signal to arrive.',
  },
  passNoteSame: {
    it: 'Il nodo s è anche il nodo c, quindi la distanza è 0.',
    en: 'Node s is also node c, so the distance is 0.',
  },
  passHeard: { it: 'Il nodo osservato ha già sentito il segnale', en: 'The observed node has heard the signal' },
  passHeardHint: { it: 'Legge {v}: il segnale è arrivato dal nodo {s}.', en: 'It reads {v}: the signal has come from node {s}.' },
  passWaiting: { it: 'Il segnale non è ancora arrivato al nodo osservato', en: 'The signal has not reached the observed node yet' },
  passWaitingHint: {
    it: 'Legge {v}. Il nodo {s} è a {d} {ed} dal nodo {c}: dopo {k} round il nodo {c} sente solo i nodi entro {k} {ek}.',
    en: 'It reads {v}. Node {s} is {d} {ed} away from node {c}: after {k} {rk} node {c} only hears the nodes within {k} {ek}.',
  },
  passLost: { it: 'Il nodo osservato ha perso il proprio segnale', en: 'The observed node has lost its own signal' },
  passLostHint: {
    it: 'Legge {v}. Il nodo {s} è sia il nodo con il segnale sia quello osservato: senza self-loop non ascolta più sé stesso, quindi il suo valore sparisce finché non glielo rimandano i vicini.',
    en: 'It reads {v}. Node {s} is both the signal node and the observed one: without a self-loop it no longer hears itself, so its value vanishes until the neighbors send it back.',
  },
  readRound: { it: 'round', en: 'round' },
  readReached: { it: 'raggiunti', en: 'reached' },
  readField: { it: 'campo', en: 'field' },
  passHowToRead: {
    it: 'Ogni cerchio è un socio del club (il numero è il suo indice) e ogni linea è un’amicizia. Il colore è il valore del nodo, in rapporto al massimo del round. Il contorno spesso racchiude i nodi che il nodo osservato può sentire in k round (il suo campo recettivo). Il quadrato è il nodo da cui parte il segnale e l’anello tratteggiato è il nodo osservato. Puoi anche toccare un nodo per scegliere dove mettere il segnale.',
    en: 'Each circle is a club member (the number is its index) and each line is a friendship. The color is the value of the node, relative to the maximum of the round. The thick outline encloses the nodes the observed node can hear within k rounds (its receptive field). The square is the node where the signal starts and the dashed ring is the observed node. You can also tap a node to choose where the signal starts.',
  },
  legendHeat: { it: 'Colore: valore del nodo (viola = 0, giallo = massimo del round)', en: 'Color: value of the node (purple = 0, yellow = maximum of the round)' },
  legendField: { it: 'Contorno spesso: entro k archi dal nodo osservato', en: 'Thick outline: within k edges of the observed node' },
  legendSource: { it: 'Quadrato: nodo con il segnale iniziale', en: 'Square: node with the initial signal' },
  legendObserved: { it: 'Anello tratteggiato: nodo osservato', en: 'Dashed ring: observed node' },
  legendEdge: { it: 'Linea: amicizia tra due soci', en: 'Line: friendship between two members' },

  /* ---- medium: GCN ---- */
  gcnGraphTitle: { it: 'Fazione prevista per ogni nodo', en: 'Predicted faction of every node' },
  embedTitle: { it: 'Embedding nascosto a 2 dimensioni', en: 'Hidden 2D embedding' },
  curveTitle: { it: 'Loss e precisione durante l’addestramento', en: 'Loss and accuracy during training' },
  model: { it: 'Modello', en: 'Model' },
  modelGcn: { it: 'GCN (con archi)', en: 'GCN (with edges)' },
  modelMlp: { it: 'MLP (senza archi)', en: 'MLP (no edges)' },
  lr: { it: 'Learning rate η', en: 'Learning rate η' },
  gcnNote0: {
    it: 'Epoca 0: pesi casuali, nessuna previsione ancora. Premi Un passo o Avvia per addestrare; solo i nodi 0 e 33 (quadrati) hanno un’etichetta.',
    en: 'Epoch 0: random weights, no prediction yet. Press One step or Play to train; only nodes 0 and 33 (squares) have a label.',
  },
  gcnFixed: {
    it: 'Pesi iniziali con seme {seed}, feature one-hot (X = I), 2 unità nascoste con tanh, discesa del gradiente a lotto intero per {n} epoche. Si ricalcola tutto nel browser a ogni cambio.',
    en: 'Initial weights with seed {seed}, one-hot features (X = I), 2 hidden units with tanh, full-batch gradient descent for {n} epochs. Everything is recomputed in the browser at every change.',
  },
  regimeUntrained: { it: 'Non ancora addestrato', en: 'Not trained yet' },
  regimeUntrainedHint: { it: 'Epoca 0: i pesi sono quelli casuali di partenza.', en: 'Epoch 0: the weights are the random initial ones.' },
  regimeLearning: { it: 'In addestramento', en: 'Training' },
  regimeLearningHint: { it: 'Sui nodi senza etichetta la precisione è {a} (loss {l}).', en: 'On the unlabelled nodes the accuracy is {a} (loss {l}).' },
  regimeGeneralizes: { it: 'Generalizza grazie agli archi', en: 'Generalizes thanks to the edges' },
  regimeGeneralizesHint: {
    it: '{h} nodi senza etichetta su 32 sono indovinati ({a}), con due sole etichette.',
    en: '{h} of the 32 unlabelled nodes are right ({a}), with just two labels.',
  },
  regimeMemorizes: { it: 'Memorizza, non generalizza', en: 'Memorizes, does not generalize' },
  regimeMemorizesHint: {
    it: 'I due nodi etichettati sono giusti, ma sugli altri 32 la precisione è {a}: come tirare una moneta.',
    en: 'The two labelled nodes are right, but on the other 32 the accuracy is {a}: like flipping a coin.',
  },
  readEpoch: { it: 'epoca', en: 'epoch' },
  readLoss: { it: 'loss', en: 'loss' },
  readAcc: { it: 'prec. 32', en: 'acc. 32' },
  readTrainAcc: { it: 'prec. 2', en: 'acc. 2' },
  gcnHowToRead: {
    it: 'Nel grafo il colore è la fazione prevista (blu = Mr. Hi, arancione = Officer, grigio = ancora nessuna previsione). I quadrati sono i due nodi con etichetta e il contorno spesso segna un errore rispetto alla vera divisione. Nel piano sotto il grafo ogni punto è un nodo, collocato dalle sue 2 attivazioni nascoste. Nel grafico in basso la linea continua è la loss e quella tratteggiata la precisione sui 32 nodi senza etichetta.',
    en: 'In the graph the color is the predicted faction (blue = Mr. Hi, orange = Officer, gray = no prediction yet). Squares are the two labelled nodes and a thick outline marks a mistake against the true split. In the plane each point is a node, placed by its 2 hidden activations. In the chart at the bottom the solid line is the loss and the dashed line the accuracy on the 32 unlabelled nodes.',
  },
  legendA: { it: 'Blu: prevista fazione Mr. Hi', en: 'Blue: predicted faction Mr. Hi' },
  legendB: { it: 'Arancione: prevista fazione Officer', en: 'Orange: predicted faction Officer' },
  legendNone: { it: 'Grigio: nessuna previsione (epoca 0)', en: 'Gray: no prediction (epoch 0)' },
  legendWrong: { it: 'Contorno spesso: previsione sbagliata', en: 'Thick outline: wrong prediction' },
  legendLabelled: { it: 'Quadrato: nodo con etichetta (0 e 33)', en: 'Square: labelled node (0 and 33)' },
  legendLoss: { it: 'Linea continua: loss', en: 'Solid line: loss' },
  legendAcc: { it: 'Linea tratteggiata: precisione sui 32 nodi senza etichetta', en: 'Dashed line: accuracy on the 32 unlabelled nodes' },
  embedX: { it: 'unità nascosta 1', en: 'hidden unit 1' },
  embedY: { it: 'unità nascosta 2', en: 'hidden unit 2' },
  curveX: { it: 'epoca', en: 'epoch' },
  curveY: { it: 'loss e precisione', en: 'loss and accuracy' },
  gcnAria: {
    it: 'Club di karate colorato dalla fazione prevista da {model}. Epoca {t} di {n}: precisione sui 32 nodi senza etichetta {a}, loss {l}.',
    en: 'Karate club colored by the faction predicted by the {model}. Epoch {t} of {n}: accuracy on the 32 unlabelled nodes {a}, loss {l}.',
  },
  gcnAria0: {
    it: 'Club di karate prima dell’addestramento: nessuna previsione.',
    en: 'Karate club before training: no prediction yet.',
  },
  embedAria: {
    it: 'Embedding a 2 dimensioni dei 34 nodi alla epoca {t}: ogni punto è un nodo, colorato dalla fazione prevista.',
    en: '2D embedding of the 34 nodes at epoch {t}: each point is a node, colored by the predicted faction.',
  },
  embedAria0: { it: 'Embedding a 2 dimensioni: vuoto prima dell’addestramento.', en: '2D embedding: empty before training.' },
  curveAria: {
    it: 'Loss e precisione per epoca. All’epoca {t}: loss {l}, precisione {a}.',
    en: 'Loss and accuracy per epoch. At epoch {t}: loss {l}, accuracy {a}.',
  },
  curveAria0: { it: 'Loss e precisione per epoca: nessun dato prima del primo passo.', en: 'Loss and accuracy per epoch: no data before the first step.' },
  modelNameGcn: { it: 'GCN', en: 'GCN' },
  modelNameMlp: { it: 'MLP senza archi', en: 'MLP without edges' },

  /* ---- hard ---- */
  smoothTitle: { it: 'I 34 nodi al crescere della profondità', en: 'The 34 nodes as depth grows' },
  depth: { it: 'Strati k (potenza di Â)', en: 'Layers k (power of Â)' },
  energyTitle: { it: 'Energia di Dirichlet normalizzata (scala log)', en: 'Normalized Dirichlet energy (log scale)' },
  energyX: { it: 'strati k', en: 'layers k' },
  energyY: { it: 'energia (log)', en: 'energy (log)' },
  smoothAria: {
    it: 'Club di karate colorato dai valori di Â alla {k} applicata a feature casuali. Energia di Dirichlet {e}, differenza media tra due nodi {s}.',
    en: 'Karate club colored by the values of Â to the power {k} applied to random features. Dirichlet energy {e}, mean difference between two nodes {s}.',
  },
  energyAria: {
    it: 'Energia di Dirichlet normalizzata per k da 0 a 64, in scala logaritmica: a k = {k} vale {e}.',
    en: 'Normalized Dirichlet energy for k from 0 to 64, on a log scale: at k = {k} it is {e}.',
  },
  smoothDiverse: { it: 'I nodi sono ancora ben distinguibili', en: 'The nodes are still easy to tell apart' },
  smoothDiverseHint: { it: 'Energia {e}: i colori variano da nodo a nodo.', en: 'Energy {e}: the colors vary from node to node.' },
  smoothFlattening: { it: 'I colori si stanno appiattendo', en: 'The colors are flattening' },
  smoothFlatteningHint: { it: 'Energia {e}: i vicini hanno ormai quasi lo stesso valore.', en: 'Energy {e}: neighbors now hold almost the same value.' },
  smoothOver: { it: 'Oversmoothing: tutti i nodi uguali', en: 'Oversmoothing: all nodes alike' },
  smoothOverHint: {
    it: 'Energia {e}: dopo {k} strati i valori non dipendono più dal nodo, e l’informazione di partenza è persa.',
    en: 'Energy {e}: after {k} layers the values no longer depend on the node, and the starting information is lost.',
  },
  readDepth: { it: 'strati', en: 'layers' },
  readEnergy: { it: 'energia', en: 'energy' },
  readSpread: { it: 'differenza', en: 'spread' },
  readWl: { it: '1-WL', en: '1-WL' },
  readWlSame: { it: 'uguali', en: 'same' },
  readWlDiff: { it: 'diversi', en: 'differ' },
  readPerm: { it: 'cambio', en: 'change' },
  smoothHowToRead: {
    it: 'Il colore di ogni nodo è il suo valore Âᵏx diviso per √d̃ (la radice del grado più 1), la parte che Âᵏ non cancella; la scala va dal blu (negativo) al rosso (positivo) ed è fissa. Con k grande tutti i nodi hanno lo stesso colore: l’energia di Dirichlet, che misura quanto i vicini differiscono, tende a 0 (il grafico è in scala logaritmica). Sotto, i grafi colorati dal test 1-WL: lo stesso colore (e la stessa lettera) significa lo stesso colore in entrambi i grafi.',
    en: 'The color of each node is its value Âᵏx divided by √d̃ (the square root of its degree plus 1), the part that Âᵏ does not erase; the scale goes from blue (negative) to red (positive) and is fixed. With large k all nodes have the same color: the Dirichlet energy, which measures how much neighbors differ, goes to 0 (the chart is on a log scale). Below, the graphs colored by the 1-WL test: the same color (and the same letter) means the same color in both graphs.',
  },
  legendNeg: { it: 'Blu: valore negativo', en: 'Blue: negative value' },
  legendPos: { it: 'Rosso: valore positivo', en: 'Red: positive value' },
  legendEnergy: { it: 'Linea: energia di Dirichlet normalizzata', en: 'Line: normalized Dirichlet energy' },
  legendWl: { it: 'Cerchi con lettera: colore 1-WL del nodo', en: 'Circles with a letter: 1-WL color of the node' },

  wlTitle: { it: 'Test 1-WL su due grafi', en: '1-WL test on two graphs' },
  wlPair: { it: 'Coppia di grafi', en: 'Pair of graphs' },
  wlPairCycles: { it: 'Due triangoli / esagono', en: 'Two triangles / hexagon' },
  wlPairTrees: { it: 'Cammino / stella', en: 'Path / star' },
  wlRounds: { it: 'Round di raffinamento', en: 'Refinement rounds' },
  wlGraphAria: { it: '{name}: colori 1-WL dopo {r} round, {hist}.', en: '{name}: 1-WL colors after {r} rounds, {hist}.' },
  wlHist: { it: '{c} nodi di colore {l}', en: '{c} nodes of color {l}' },
  wlSame: {
    it: 'Stessi colori, stessi conteggi: 1-WL non distingue i due grafi, e nemmeno una rete a passaggio di messaggi con feature identiche (uscita {a} contro {b}).',
    en: 'Same colors, same counts: 1-WL cannot tell the two graphs apart, and neither can a message-passing network with identical features (output {a} versus {b}).',
  },
  wlDiff: {
    it: 'I conteggi dei colori sono diversi: 1-WL distingue i due grafi, e anche la rete giocattolo ({a} contro {b}).',
    en: 'The color counts differ: 1-WL tells the two graphs apart, and so does the toy network ({a} versus {b}).',
  },
  wlNote0: {
    it: 'Round 0: tutti i nodi hanno lo stesso colore (feature identiche). Aumenta i round per far arrivare l’informazione dei vicini.',
    en: 'Round 0: all nodes have the same color (identical features). Increase the rounds to bring in the neighbors’ information.',
  },
  wlToy: {
    it: 'Rete giocattolo: hᵢ ← tanh(0.7·hᵢ + 0.5·Σⱼ hⱼ + 0.1), ingressi 1, uscita = media dei nodi.',
    en: 'Toy network: hᵢ ← tanh(0.7·hᵢ + 0.5·Σⱼ hⱼ + 0.1), inputs 1, output = mean over the nodes.',
  },

  permTitle: { it: 'Invarianza per permutazione', en: 'Permutation invariance' },
  permReadout: { it: 'Lettura del grafo', en: 'Graph readout' },
  permSum: { it: 'Somma', en: 'Sum' },
  permMax: { it: 'Massimo', en: 'Max' },
  permFlatten: { it: 'Concatena', en: 'Concatenate' },
  permShuffle: { it: 'Mescola i nodi', en: 'Shuffle nodes' },
  permRestore: { it: 'Ordine originale', en: 'Original order' },
  permBefore: { it: 'Prima: {v}', en: 'Before: {v}' },
  permAfter: { it: 'Dopo: {v}', en: 'After: {v}' },
  permFirst: { it: '(primi 3 numeri)', en: '(first 3 numbers)' },
  permSame: {
    it: 'Uscita invariata: la differenza massima è {d}, solo arrotondamenti.',
    en: 'Output unchanged: the largest difference is {d}, rounding only.',
  },
  permChanged: {
    it: 'L’uscita è cambiata: la differenza massima è {d}. Questa lettura dipende dall’ordine dei nodi.',
    en: 'The output changed: the largest difference is {d}. This readout depends on the node order.',
  },
  permNode: {
    it: 'Il nodo 0 ora è la riga {r}, e il suo vettore di uscita è lo stesso (differenza {d}): lo strato è equivariante.',
    en: 'Node 0 is now row {r}, and its output vector is the same (difference {d}): the layer is equivariant.',
  },
  permNone: {
    it: 'Ordine originale. Premi «Mescola i nodi»: i nodi cambiano numero, con le loro feature e le loro amicizie, e la rete ricalcola tutto.',
    en: 'Original order. Press “Shuffle nodes”: the nodes get new numbers, together with their features and friendships, and the network recomputes everything.',
  },
  permNet: {
    it: 'Rete: 2 strati di GCN con pesi casuali fissi, 3 feature casuali per nodo, lettura sui 34 nodi.',
    en: 'Network: 2 GCN layers with fixed random weights, 3 random features per node, readout over the 34 nodes.',
  },
  permShuffles: { it: 'Rimescolamenti: {n}', en: 'Shuffles: {n}' },
} satisfies Record<string, LangText>;
