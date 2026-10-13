import type { Lang, LangText } from '../../i18n';
import type { Activation, Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // Controls
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  view: { it: 'Vista', en: 'View' },
  viewGradient: { it: 'Gradiente per strato', en: 'Gradient per layer' },
  viewLandscape: { it: 'Paesaggio della loss', en: 'Loss landscape' },
  show: { it: 'Reti mostrate', en: 'Networks shown' },
  showPlain: { it: 'Semplice', en: 'Plain' },
  showBoth: { it: 'Entrambe', en: 'Both' },
  showResidual: { it: 'Con salti', en: 'With skips' },
  depth: { it: 'Profondità L (strati)', en: 'Depth L (layers)' },
  activation: { it: 'Attivazione', en: 'Activation' },
  activationNames: {
    sigmoid: { it: 'Sigmoide', en: 'Sigmoid' },
    tanh: { it: 'Tanh', en: 'Tanh' },
    relu: { it: 'ReLU', en: 'ReLU' },
  } satisfies Record<Activation, LangText>,
  beta: { it: 'Scala del ramo residuo β', en: 'Residual branch scale β' },
  noBlocks: {
    it: 'Con L = 2 non ci sono blocchi residui: le due reti coincidono.',
    en: 'With L = 2 there are no residual blocks: the two networks coincide.',
  },
  landscapeFixed: {
    it: 'Il paesaggio è precalcolato per questo scenario: {act}, L = {L}, {n} punti, Adam, {steps} passi. Profondità e attivazione non si cambiano qui; β sceglie la sezione residua più vicina ({beta}).',
    en: 'The landscape is precomputed for this scenario: {act}, L = {L}, {n} points, Adam, {steps} steps. Depth and activation cannot be changed here; β picks the closest residual slice ({beta}).',
  },

  // Gradient view
  gradientTitle: { it: 'Norma del gradiente di ogni strato (scala logaritmica)', en: 'Gradient norm of every layer (logarithmic scale)' },
  fixedBatch: {
    it: 'Batch fisso: {b} esempi, larghezza {n}, seme {s}, pesi e batch identici per le due reti. Il gradiente è calcolato con la vera backpropagation.',
    en: 'Fixed batch: {b} examples, width {n}, seed {s}, weights and batch identical for the two networks. The gradient comes from real backpropagation.',
  },
  xLabel: { it: 'strato l (1 = ingresso, L = uscita)', en: 'layer l (1 = input, L = output)' },
  xLabelBackward: { it: 'backpropagation: da destra a sinistra', en: 'backpropagation runs right to left' },
  chartAria: {
    it: 'Norma del gradiente dei pesi di ogni strato, scala logaritmica, rete di {L} strati con {act}, β = {beta}.{plain}{residual}',
    en: 'Gradient norm of the weights of every layer, logarithmic scale, network of {L} layers with {act}, β = {beta}.{plain}{residual}',
  },
  chartAriaPlain: {
    it: ' Rete semplice: strato 1 {first}, strato {L} {last}, r = {r}.',
    en: ' Plain network: layer 1 {first}, layer {L} {last}, r = {r}.',
  },
  chartAriaResidual: {
    it: ' Rete con salti: strato 1 {first}, strato {L} {last}, r = {r}.',
    en: ' Network with skips: layer 1 {first}, layer {L} {last}, r = {r}.',
  },
  regionLabel: { it: 'Grafico del gradiente per strato', en: 'Chart of the gradient per layer' },
  previewHint: {
    it: 'Cambia la profondità: la linea tratteggiata (rete semplice) precipita, quella continua (con salti) resta in alto.',
    en: 'Change the depth: the dashed line (plain network) plunges, the solid one (with skips) stays up.',
  },

  // Landscape view
  landscapeTitle: { it: 'Sezione della loss attorno ai pesi addestrati', en: 'Loss slice around the trained weights' },
  plotPlain: { it: 'Rete semplice', en: 'Plain network' },
  plotResidual: { it: 'Rete con salti (β = {beta})', en: 'Network with skips (β = {beta})' },
  axisA: { it: 'direzione 1', en: 'direction 1' },
  axisB: { it: 'direzione 2', en: 'direction 2' },
  landscapeAria: {
    it: '{name}: sezione della loss attorno ai pesi addestrati. ℒ al centro {center}, mediana {median}, il {share}% della sezione ha ℒ ≤ {good}.',
    en: '{name}: slice of the loss around the trained weights. ℒ at the center {center}, median {median}, {share}% of the slice has ℒ ≤ {good}.',
  },
  curvesTitle: { it: 'Loss durante l’addestramento (scala logaritmica)', en: 'Loss during training (logarithmic scale)' },
  curvesAxisX: { it: 'passo di Adam', en: 'Adam step' },
  curvesAxisY: { it: 'loss ℒ', en: 'loss ℒ' },
  curvesAria: {
    it: 'Loss di addestramento in funzione del passo, scala logaritmica. Alla fine: rete semplice {plain}, rete con salti {residual}.',
    en: 'Training loss against the step, logarithmic scale. At the end: plain network {plain}, network with skips {residual}.',
  },
  loadingLandscape: { it: 'Caricamento del paesaggio…', en: 'Loading the landscape…' },

  // Readouts
  readoutTitle: { it: 'Valori', en: 'Values' },

  // Status
  regimeNames: {
    vanishing: { it: 'svanisce', en: 'vanishing' },
    balanced: { it: 'stabile', en: 'balanced' },
    exploding: { it: 'esplode', en: 'exploding' },
  } satisfies Record<Regime, LangText>,
  verdictBoth: { it: 'Semplice: {p} · Con salti: {r}', en: 'Plain: {p} · With skips: {r}' },
  verdictPlain: { it: 'Rete semplice: {p}', en: 'Plain network: {p}' },
  verdictResidual: { it: 'Rete con salti: {r}', en: 'Network with skips: {r}' },
  hint: {
    identical: {
      it: 'Senza blocchi residui le due reti coincidono: nessuna differenza da mostrare.',
      en: 'Without residual blocks the two networks coincide: no difference to show.',
    },
    skipsRescue: {
      it: 'I salti lasciano passare il gradiente: r passa da {rp} (semplice) a {rr} (con salti).',
      en: 'The skips let the gradient through: r goes from {rp} (plain) to {rr} (with skips).',
    },
    skipsHelp: {
      it: 'Nessuna rete svanisce, ma i salti tolgono dei fattori piccoli dalla catena: r passa da {rp} (semplice) a {rr} (con salti).',
      en: 'Neither network vanishes, but the skips remove small factors from the chain: r goes from {rp} (plain) to {rr} (with skips).',
    },
    branchTooStrong: {
      it: 'Il ramo è troppo forte: il segnale d’errore δ cresce di {rd} volte tra l’uscita e l’ingresso e la norma totale è {tot}. Abbassa β.',
      en: 'The branch is too strong: the error signal δ grows by a factor {rd} between output and input and the total norm is {tot}. Lower β.',
    },
    similar: {
      it: 'Le due reti hanno r simili ({rp} contro {rr}): a questa profondità e con questa attivazione il prodotto dei fattori non è ancora un problema.',
      en: 'The two networks have similar r ({rp} against {rr}): at this depth and with this activation the product of factors is not a problem yet.',
    },
    plainOnly: {
      it: 'Rete semplice: r = {rp}, norma totale {tp}.',
      en: 'Plain network: r = {rp}, total norm {tp}.',
    },
    residualOnly: {
      it: 'Rete con salti: r = {rr}, norma totale {tr}.',
      en: 'Network with skips: r = {rr}, total norm {tr}.',
    },
    generic: {
      it: 'Confronta r e la norma totale nei valori qui sotto.',
      en: 'Compare r and the total norm in the values below.',
    },
  } satisfies Record<string, LangText>,
  landscapeVerdict: { it: 'Zona buona (ℒ ≤ {good}): semplice {a}% · con salti {b}%', en: 'Good region (ℒ ≤ {good}): plain {a}% · with skips {b}%' },
  landscapeHint: {
    stuck: {
      it: 'La rete semplice non è uscita dal plateau ℒ = ln 2 ≈ 0.693: la sezione è piatta, nessuna direzione porta in basso.',
      en: 'The plain network never left the plateau ℒ = ln 2 ≈ 0.693: the slice is flat, no direction leads down.',
    },
    wider: {
      it: 'Stessa loss al centro, ma la valle della rete con salti è molto più larga: la rete semplice peggiora molto di più spostandosi di poco.',
      en: 'Same loss at the center, but the valley of the network with skips is much wider: the plain network gets much worse after a small move.',
    },
    similar: {
      it: 'Le due sezioni sono simili: a questa profondità i salti cambiano poco il paesaggio.',
      en: 'The two slices are similar: at this depth skips change the landscape little.',
    },
    narrower: {
      it: 'La rete con salti ha la valle più stretta: con questo β il ramo è troppo forte.',
      en: 'The network with skips has the narrower valley: with this β the branch is too strong.',
    },
  } satisfies Record<string, LangText>,

  // Legend
  legendPlain: { it: 'Rete semplice (tratteggiata)', en: 'Plain network (dashed)' },
  legendResidual: { it: 'Rete con salti: y = x + F(x) (continua)', en: 'Network with skips: y = x + F(x) (solid)' },
  legendBands: { it: 'Colore: valore della loss (viola scuro basso, giallo alto)', en: 'Color: loss value (dark purple low, yellow high)' },
  legendCenter: { it: 'Pesi raggiunti dall’addestramento', en: 'Weights reached by training' },
  howToReadGradient: {
    it: 'Ogni punto è la norma del gradiente dei pesi di uno strato; l’asse verticale è logaritmico, quindi una tacca in più vale dieci volte tanto. Lo strato 1 è vicino all’ingresso, lo strato L all’uscita, e la backpropagation procede da destra a sinistra. Una linea che sale verso sinistra indica un gradiente che cresce risalendo la rete, una che scende un gradiente che svanisce. r è il rapporto tra il gradiente del primo e dell’ultimo strato: vicino a 1 significa che tutti gli strati imparano alla stessa velocità.',
    en: 'Each point is the gradient norm of the weights of one layer; the vertical axis is logarithmic, so one more tick means ten times as much. Layer 1 is next to the input, layer L next to the output, and backpropagation goes from right to left. A line that rises toward the left means a gradient that grows as it climbs back up the network, one that falls means a vanishing gradient. r is the ratio between the gradient of the first and of the last layer: close to 1 means every layer learns at the same speed.',
  },
  howToReadLandscape: {
    it: 'Ogni riquadro è una sezione piana della loss attorno ai pesi trovati dall’addestramento (la stella). Si prendono due direzioni casuali nello spazio dei pesi, normalizzate riga per riga come in Li et al. (2018), e si calcola ℒ spostandosi di a e b volte quelle direzioni, con a e b tra −0.5 e 0.5. Colori e linee corrispondono agli stessi valori di ℒ nei due riquadri. Una valle larga appare come una grande macchia scura attorno alla stella; una valle stretta come poche fasce fitte. È una sola sezione scelta a caso: dà un’idea del paesaggio, non lo descrive tutto.',
    en: 'Each panel is a flat slice of the loss around the weights found by training (the star). Two random directions in weight space are taken, normalized row by row as in Li et al. (2018), and ℒ is computed by moving a and b times those directions, with a and b between −0.5 and 0.5. Colors and lines stand for the same values of ℒ in both panels. A wide valley looks like a large dark patch around the star; a narrow one like a few tight bands. It is a single random slice: it gives an idea of the landscape, it does not describe all of it.',
  },
} as const;
