import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

// .lab-subtitle strings are shown in capitals: no Greek letters and no one-letter symbols in the titles.
export const strings = {
  // ---- Loading ---------------------------------------------------------------------------------
  loading: { it: 'Carico la rete della lezione 4.4 e le 16 cifre di prova…', en: 'Loading the network of lesson 4.4 and the 16 test digits…' },
  loadError: { it: 'Non riesco a caricare la rete e le cifre.', en: 'Could not load the network and the digits.' },
  retry: { it: 'Riprova', en: 'Try again' },
  waiting: { it: 'In attesa dei dati della rete.', en: 'Waiting for the network data.' },

  // ---- Picking a digit -------------------------------------------------------------------------
  pickTitle: { it: 'Cifra attaccata', en: 'Digit under attack' },
  samplesClean: { it: 'Cifre pulite del test', en: 'Clean test digits' },
  samplesAmbiguous: { it: 'Cifre ambigue: etichetta / cifra con cui si confonde', en: 'Ambiguous digits: label / digit it is confused with' },
  sampleClean: { it: 'Carica la cifra pulita {label} del test', en: 'Load the clean test digit {label}' },
  sampleAmbiguous: {
    it: 'Carica la cifra ambigua {pair}: è un {label}, ma somiglia a un {rival}',
    en: 'Load the ambiguous digit {pair}: it is a {label}, but it looks like a {rival}',
  },

  // ---- Titles ----------------------------------------------------------------------------------
  controlsTitle: { it: 'Controlli', en: 'Controls' },
  readoutTitle: { it: 'Cosa vede la rete', en: 'What the network sees' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  probTitle: { it: 'Probabilità della rete (softmax)', en: 'Network probabilities (softmax)' },
  probNote: { it: 'Barra piena: dopo l’attacco. Contorno tratteggiato: prima.', en: 'Filled bar: after the attack. Dashed outline: before.' },
  imagesTitle: { it: 'Originale, perturbazione, immagine avversaria', en: 'Original, perturbation, adversarial image' },

  // ---- Panels ----------------------------------------------------------------------------------
  panelOriginal: { it: 'Originale x', en: 'Original x' },
  panelDelta: { it: 'Perturbazione δ', en: 'Perturbation δ' },
  panelAdversarial: { it: 'Avversaria x + δ', en: 'Adversarial x + δ' },
  grayNote: { it: 'nero 0 · bianco 1', en: 'black 0 · white 1' },
  deltaNote: { it: 'rosso: pixel più chiaro · blu: più scuro', en: 'red: pixel made lighter · blue: darker' },
  panelAria: { it: '{title}: immagine di 28 per 28 pixel. {note}', en: '{title}: image of 28 by 28 pixels. {note}' },

  // ---- Easy ------------------------------------------------------------------------------------
  epsSlider: { it: 'ε, in scala di pixel (0–1)', en: 'ε, on the pixel scale (0–1)' },
  noiseCheck: { it: 'Rumore casuale invece del gradiente (stessi segni ±ε, ma a caso)', en: 'Random noise instead of the gradient (same ±ε, but random signs)' },
  previewHint: {
    it: 'Muovi ε: con il segno del gradiente la cifra cambia pochissimo ma la risposta può cambiare.',
    en: 'Move ε: with the sign of the gradient the digit hardly changes but the answer can.',
  },
  previewCaption: {
    it: 'ε = {eps}: la rete dice {pred} con {p} (prima: {before}, con {pBefore}).',
    en: 'ε = {eps}: the network says {pred} with {p} (before: {before}, with {pBefore}).',
  },

  // ---- Medium ----------------------------------------------------------------------------------
  alphaSlider: { it: 'Passo α di ogni iterazione', en: 'Step size α of each iteration' },
  stepsSlider: { it: 'Numero di passi K', en: 'Number of steps K' },
  targetedCheck: { it: 'Attacco mirato: fai vedere alla rete la classe scelta', en: 'Targeted attack: make the network see the chosen class' },
  targetSlider: { it: 'Classe bersaglio', en: 'Target class' },
  lossTitle: { it: 'La loss che l’attacco usa, passo dopo passo', en: 'The loss the attack works on, step by step' },
  lossAxisX: { it: 'passo t', en: 'step t' },
  lossAxisYUntargeted: { it: 'loss della classe vera', en: 'loss of the true class' },
  lossAxisYTargeted: { it: 'loss della classe bersaglio', en: 'loss of the target class' },
  lossAria: { it: 'Grafico della loss ad ogni passo dell’attacco, con il cursore al passo {k}', en: 'Chart of the loss at each step of the attack, with the cursor at step {k}' },
  curveTitle: { it: 'Accuratezza sulle 16 cifre al crescere dell’attacco', en: 'Accuracy on the 16 digits as the attack grows' },
  curveAxisX: { it: 'ε (scala dei pixel)', en: 'ε (pixel scale)' },
  curveAxisY: { it: 'accuratezza', en: 'accuracy' },
  curveAria: { it: 'Accuratezza sulle 16 cifre in funzione di ε per rumore casuale, FGSM e PGD.', en: 'Accuracy on the 16 digits as a function of ε for random noise, FGSM and PGD.' },
  curveComputing: { it: 'Calcolo la curva… {done}%', en: 'Computing the curve… {done}%' },
  curveAt: {
    it: 'A ε = {eps}: rumore casuale {random}/16 · FGSM {fgsm}/16 · PGD {pgd}/16 cifre ancora giuste.',
    en: 'At ε = {eps}: random noise {random}/16 · FGSM {fgsm}/16 · PGD {pgd}/16 digits still right.',
  },
  curveNoPoint: {
    it: 'La curva è calcolata per ε = 0, 0.05, 0.1, …, 0.3: sposta ε su uno di questi valori per leggere i conteggi.',
    en: 'The curve is computed for ε = 0, 0.05, 0.1, …, 0.3: move ε to one of these values to read the counts.',
  },
  curveSettings: { it: 'La curva usa K = 10 passi con α = ε/4, per tutte le 16 cifre.', en: 'The curve uses K = 10 steps with α = ε/4, on all 16 digits.' },
  attackRandom: { it: 'Rumore casuale', en: 'Random noise' },
  attackFgsm: { it: 'FGSM (un passo)', en: 'FGSM (one step)' },
  attackPgd: { it: 'PGD (10 passi)', en: 'PGD (10 steps)' },

  // ---- Status (easy and medium) ----------------------------------------------------------------
  statusRobust: { it: 'Ancora riconosciuta', en: 'Still recognized' },
  statusRobustHint: { it: 'Dopo l’attacco la rete dice {pred} con {p}: è ancora la classe giusta.', en: 'After the attack the network says {pred} with {p}: still the right class.' },
  statusFooled: { it: 'Ingannata', en: 'Fooled' },
  statusFooledHint: { it: 'La rete dice {pred} con {p}, ma la cifra è un {label}.', en: 'The network says {pred} with {p}, but the digit is a {label}.' },
  statusFooledTargetHint: { it: 'La rete dice {pred} con {p}: il bersaglio {pred} è raggiunto.', en: 'The network says {pred} with {p}: the target {pred} is reached.' },
  statusWrong: { it: 'Già sbagliata prima', en: 'Already wrong before' },
  statusWrongHint: { it: 'Senza attacco la rete dice già {before} invece di {label}; ora dice {pred} con {p}.', en: 'With no attack the network already says {before} instead of {label}; now it says {pred} with {p}.' },
  statusWaiting: { it: 'In attesa dei dati', en: 'Waiting for the data' },
  statusWaitingHint: { it: 'Appena la rete è caricata vedrai l’attacco.', en: 'As soon as the network is loaded you will see the attack.' },
  statusError: { it: 'Dati non caricati', en: 'Data not loaded' },
  statusErrorHint: { it: 'Senza la rete non c’è nessun attacco da mostrare: premi «Riprova».', en: 'Without the network there is no attack to show: press “Try again”.' },

  // ---- Hard: toy selector and linear toy -------------------------------------------------------
  toyTitle: { it: 'Due giocattoli', en: 'Two toys' },
  toyLinear: { it: 'Perché succede: il modello lineare', en: 'Why it happens: the linear model' },
  toyTrain: { it: 'Come difendersi: l’addestramento avversario', en: 'How to defend: adversarial training' },
  dimSlider: { it: 'Dimensione n dell’ingresso', en: 'Input dimension n' },
  epsLinearSlider: { it: 'ε per ogni coordinata', en: 'ε on every coordinate' },
  linearFormula: { it: 'Punteggio s = wᵀx + b, tenuto a {m} sopra la soglia per ogni n. Perturbazione: x − ε·segno(w).', en: 'Score s = wᵀx + b, held at {m} above the threshold for every n. Perturbation: x − ε·sign(w).' },
  scoreBarsTitle: { it: 'Punteggio prima e dopo', en: 'Score before and after' },
  barClean: { it: 'prima', en: 'before' },
  barSign: { it: 'ε·segno', en: 'ε·sign' },
  barNoise: { it: 'casuale', en: 'random' },
  scoreBarsAria: { it: 'Punteggio pulito {a}, dopo ε per il segno di w {b}, dopo segni casuali {c}.', en: 'Clean score {a}, after ε times the sign of w {b}, after random signs {c}.' },
  needTitle: { it: 'Quanto grande deve essere la modifica per ribaltare il punteggio', en: 'How large the change must be to flip the score' },
  needAxisX: { it: 'dimensione n', en: 'dimension n' },
  needAxisY: { it: 'ε necessario', en: 'ε needed' },
  needAria: { it: 'ε necessario per ribaltare il punteggio in funzione della dimensione n: con il segno di w e con segni casuali. Cursore a n = {n}.', en: 'ε needed to flip the score as a function of the dimension n: with the sign of w and with random signs. Cursor at n = {n}.' },
  linearFlipped: { it: 'Il punteggio è ribaltato', en: 'The score is flipped' },
  linearFlippedHint: { it: 'Con ε = {eps} il punteggio passa da {a} a {b}: sotto la soglia, classe cambiata.', en: 'With ε = {eps} the score goes from {a} to {b}: below the threshold, class changed.' },
  linearHeld: { it: 'Il punteggio resta sopra la soglia', en: 'The score stays above the threshold' },
  linearHeldHint: { it: 'Servirebbe ε ≥ {need}: con ε = {eps} il punteggio passa da {a} a {b}.', en: 'It would take ε ≥ {need}: with ε = {eps} the score goes from {a} to {b}.' },

  // ---- Hard: adversarial training toy ----------------------------------------------------------
  epsTrainSlider: { it: 'ε dell’addestramento e dell’attacco', en: 'ε of the training and of the attack' },
  attackTitle: { it: 'Attacco usato per addestrare', en: 'Attack used for training' },
  trainFgsm: { it: 'FGSM', en: 'FGSM' },
  trainPgd: { it: 'PGD', en: 'PGD' },
  squaresCheck: { it: 'Disegna i quadrati ε attorno ai punti di addestramento', en: 'Draw the ε-squares around the training points' },
  standardTitle: { it: 'Addestramento standard', en: 'Standard training' },
  adversarialTitle: { it: 'Addestramento avversario', en: 'Adversarial training' },
  plotAria: { it: '{title}: confine di decisione di una piccola rete a due ingressi su due lune, a passo {k} di {n}. Accuratezza pulita {clean}, robusta {robust}.', en: '{title}: decision boundary of a small two-input network on two moons, at step {k} of {n}. Clean accuracy {clean}, robust {robust}.' },
  trainHint: {
    it: 'Il pulsante «Un passo» fa 10 aggiornamenti. Ogni cambio di ε o di attacco riparte da capo con gli stessi dati e gli stessi pesi iniziali.',
    en: '“One step” makes 10 updates. Any change of ε or of the attack restarts from scratch with the same data and the same initial weights.',
  },
    trainDone: { it: 'Addestramento finito', en: 'Training finished' },
  trainRunning: { it: 'Addestramento in corso', en: 'Training in progress' },
  trainReady: { it: 'Pronto', en: 'Ready' },
  trainStatusHint: { it: 'Passo {k} di {n}: ε = {eps}, attacco {attack}.', en: 'Step {k} of {n}: ε = {eps}, {attack} attack.' },

  // ---- Legend ----------------------------------------------------------------------------------
  legendGray: { it: 'Immagine: nero 0, bianco 1', en: 'Image: black 0, white 1' },
  legendDelta: { it: 'Perturbazione: rosso aumenta il pixel, blu lo diminuisce', en: 'Perturbation: red raises the pixel, blue lowers it' },
  legendBar: { it: 'Barra piena: probabilità dopo l’attacco', en: 'Filled bar: probability after the attack' },
  legendRef: { it: 'Contorno tratteggiato: probabilità prima', en: 'Dashed outline: probability before' },
  legendLoss: { it: 'Linea: loss al passo t', en: 'Line: loss at step t' },
  legendRandom: { it: 'Linea a puntini: rumore casuale', en: 'Dotted line: random noise' },
  legendFgsm: { it: 'Linea tratteggiata: FGSM', en: 'Dashed line: FGSM' },
  legendPgd: { it: 'Linea piena e spessa: PGD', en: 'Thick solid line: PGD' },
  legendNeedSign: { it: 'Linea piena: ε che basta con ε·segno(w)', en: 'Solid line: ε that is enough with ε·sign(w)' },
  legendNeedNoise: { it: 'Linea a puntini: ε con segni casuali (una deviazione standard)', en: 'Dotted line: ε with random signs (one standard deviation)' },
  legendScore: { it: 'Barre: punteggio; sotto zero la classe cambia', en: 'Bars: score; below zero the class changes' },
  legendClass0: { it: 'Cerchi: classe 0 (tinta di fondo: regione 0)', en: 'Circles: class 0 (background tint: region 0)' },
  legendClass1: { it: 'Rombi: classe 1 (tinta di fondo: regione 1)', en: 'Diamonds: class 1 (background tint: region 1)' },
  legendEdge: { it: 'Linea spessa continua: confine di decisione', en: 'Thick solid line: decision boundary' },
  legendSquare: { it: 'Quadrato continuo: l’attacco non ribalta il punto', en: 'Solid square: the attack does not flip the point' },
  legendSquareFlip: { it: 'Quadrato tratteggiato: l’attacco ribalta il punto', en: 'Dashed square: the attack flips the point' },

  howToReadEasy: {
    it: 'In alto a sinistra c’è una cifra del test, al centro la perturbazione δ = x′ − x (rosso: il pixel diventa più chiaro, blu: più scuro; bianco: invariato) e a destra l’immagine avversaria x′ = x + δ, tagliata a [0, 1]. A occhio le due cifre sono quasi uguali: quello che cambia è la risposta, e lo vedi nelle barre (piena dopo, tratteggiata prima). La norma L∞ di δ non supera ε; la L2 è più piccola di ε·28 perché i pixel già a 0 o a 1 non possono muoversi in una direzione.',
    en: 'Top left is a test digit, in the middle the perturbation δ = x′ − x (red: the pixel gets lighter, blue: darker; white: unchanged) and on the right the adversarial image x′ = x + δ, clipped to [0, 1]. To the eye the two digits are almost the same: what changes is the answer, which you see in the bars (filled after, dashed before). The L∞ norm of δ never exceeds ε; the L2 norm is below ε·28 because pixels already at 0 or 1 cannot move in one direction.',
  },
  howToReadMedium: {
    it: 'Il pulsante Avvia ripete i passi di PGD: ogni passo sposta l’immagine di α nella direzione del segno del gradiente e poi la riporta dentro il quadrato ±ε attorno all’originale (e dentro [0, 1]). In basso a sinistra c’è la loss su cui lavora l’attacco; in basso, l’accuratezza sulle 16 cifre contro ε per rumore casuale, FGSM e PGD. Più la curva scende presto, più la rete è fragile a quel tipo di attacco.',
    en: 'Play repeats the PGD steps: each step moves the image by α along the sign of the gradient and then brings it back inside the ±ε square around the original (and inside [0, 1]). Bottom left is the loss the attack works on; below, the accuracy on the 16 digits against ε for random noise, FGSM and PGD. The sooner a curve drops, the more fragile the network is to that kind of attack.',
  },
  howToReadLinear: {
    it: 'Il modello è lineare: s = wᵀx + b con n coordinate, e il punteggio pulito è fissato a 1 qualunque sia n. Spostare ogni coordinata di ε nella direzione −segno(wᵢ) abbassa il punteggio di ε‖w‖₁, che cresce con n; i segni casuali lo spostano di circa ε‖w‖₂, che cresce solo come √n. Il grafico mostra l’ε che basta per portare il punteggio a 0: scende con n (scala logaritmica).',
    en: 'The model is linear: s = wᵀx + b with n coordinates, and the clean score is held at 1 whatever n is. Moving every coordinate by ε in the direction −sign(wᵢ) lowers the score by ε‖w‖₁, which grows with n; random signs move it by about ε‖w‖₂, which grows only like √n. The chart shows the ε that is enough to bring the score to 0: it falls with n (logarithmic scale).',
  },
  howToReadTrain: {
    it: 'Due reti uguali (stessi dati, stessi pesi iniziali) imparano a separare le due lune. A sinistra la rete standard, a destra quella addestrata su punti attaccati dentro il quadrato ±ε. Le zone colorate sono le due regioni di decisione e la linea spessa è il confine. Un quadrato tratteggiato attorno a un punto vuol dire che l’attacco può spingere quel punto dall’altra parte del confine. Nei numeri, acc e rob sono l’accuratezza pulita e quella robusta (sotto attacco PGD) su 200 punti di test; std è la rete standard, adv quella avversaria.',
    en: 'Two identical networks (same data, same initial weights) learn to separate the two moons. On the left the standard network, on the right the one trained on attacked points inside the ±ε square. The colored areas are the two decision regions and the thick line is the boundary. A dashed square around a point means the attack can push that point across the boundary. In the numbers, acc and rob are the clean accuracy and the robust accuracy (under a PGD attack) on 200 test points; std is the standard network, adv the adversarial one.',
  },
} satisfies Record<string, LangText>;

/** Readout labels (TeX). */
export const tex = {
  linf: String.raw`\lVert\boldsymbol{\delta}\rVert_\infty`,
  l2: String.raw`\lVert\boldsymbol{\delta}\rVert_2`,
  pred: String.raw`\hat{y}`,
  predProb: String.raw`p_{\hat{y}}`,
  trueProb: String.raw`p_{y}`,
  loss: String.raw`\mathcal{L}`,
  step: 't',
  dim: 'n',
  norm1: String.raw`\lVert\mathbf{w}\rVert_1`,
  shift: String.raw`\varepsilon\lVert\mathbf{w}\rVert_1`,
  scoreSign: String.raw`s_{\mathrm{adv}}`,
  scoreNoise: String.raw`s_{\mathrm{rnd}}`,
  epsNeeded: String.raw`\varepsilon_{\mathrm{flip}}`,
  pertL2: String.raw`\lVert\boldsymbol{\delta}\rVert_2`,
  accStd: String.raw`\mathrm{acc}_{\mathrm{std}}`,
  robStd: String.raw`\mathrm{rob}_{\mathrm{std}}`,
  accAdv: String.raw`\mathrm{acc}_{\mathrm{adv}}`,
  robAdv: String.raw`\mathrm{rob}_{\mathrm{adv}}`,
} as const;

/** A probability or an accuracy as a percentage. */
export const percent = (v: number, digits = 1): string => `${(v * 100).toFixed(digits)}%`;
