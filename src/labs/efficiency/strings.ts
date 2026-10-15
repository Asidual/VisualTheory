import type { Lang, LangText } from '../../i18n';
import type { MemoryRegime } from './kv';
import type { LoraRegime } from './lora';
import type { MoeRegime } from './moe';
import type { QuantRegime } from './quant';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

const T = (it: string, en: string): LangText => ({ it, en });

/** GiB with a sensible number of digits: 2, 1.25, 0.156, 64, 128. */
export function formatGiB(v: number): string {
  const digits = v >= 100 ? 0 : v >= 10 ? 1 : v >= 1 ? 2 : 3;
  const s = v.toFixed(digits);
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

/** Value label of the memory bars: below 1 GiB in MiB, so that it is never longer than the room the bar chart leaves for it. */
export function formatMemory(gib: number): string {
  return gib < 1 ? `${formatGiB(gib * 1024)} MiB` : `${formatGiB(gib)} GiB`;
}

export const pct = (v: number, digits = 0): string => `${(v * 100).toFixed(digits)}%`;

/** Big integers with spaces as thousands separators (the same in every browser, unlike toLocaleString). */
export function formatInt(v: number): string {
  return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export const strings = {
  controlsTitle: T('Parametri', 'Settings'),
  readoutTitle: T('Numeri', 'Numbers'),
  promptsTitle: T('Esempi guidati', 'Guided examples'),
  none: T('—', '—'),
  yes: T('sì', 'yes'),
  no: T('no', 'no'),

  // ---- preview
  previewSlider: T('Token generati n', 'Generated tokens n'),
  previewPlotX: T('token generati n', 'generated tokens n'),
  previewPlotY: T('righe K/V calcolate', 'K/V rows computed'),
  previewAria: T(
    'Righe K/V calcolate in totale dopo {n} token: {a} senza cache, {b} con la cache.',
    'K/V rows computed in total after {n} tokens: {a} without a cache, {b} with the cache.',
  ),
  previewHint: T(
    'Senza cache il lavoro cresce come n(n + 1)/2, con la cache come n.',
    'Without a cache the work grows like n(n + 1)/2, with the cache like n.',
  ),
  seriesNoCache: T('senza cache', 'without cache'),
  seriesCache: T('con cache', 'with cache'),

  // ---- easy
  stepsTitle: T('Passo per passo', 'Step by step'),
  stepsNote: T(
    'Una cella è la riga K e V di un token (in tutti gli strati). Le colonne sono i passi della generazione.',
    'A cell is the K and V row of one token (in every layer). The columns are the steps of the generation.',
  ),
  gridNoCache: T('Senza cache', 'Without cache'),
  gridCache: T('Con cache', 'With cache'),
  gridAria: T(
    '{title}: al passo {step} sono state calcolate {rows} righe K/V.',
    '{title}: at step {step}, {rows} K/V rows were computed.',
  ),
  gridAriaStart: T('{title}: nessun passo ancora.', '{title}: no step yet.'),
  plotTitle: T('Righe K/V calcolate in totale', 'K/V rows computed in total'),
  plotX: T('token generati n', 'generated tokens n'),
  plotY: T('righe K/V in totale', 'K/V rows in total'),
  plotAria: T(
    'Grafico delle righe K/V calcolate in totale in funzione del numero di token: senza cache cresce come n(n + 1)/2, con la cache come n.',
    'Plot of the K/V rows computed in total against the number of tokens: without a cache it grows like n(n + 1)/2, with the cache like n.',
  ),
  memoryTitle: T('Memoria della KV cache', 'KV cache memory'),
  memoryAria: T(
    '{model}, {n} token, batch {b}, {bits} bit: la cache pesa {gib} GiB con l’attenzione scelta.',
    '{model}, {n} tokens, batch {b}, {bits} bits: the cache is {gib} GiB with the chosen attention.',
  ),
  barMha: T('MHA ({h})', 'MHA ({h})'),
  barGqa: T('GQA (8)', 'GQA (8)'),
  barMqa: T('MQA (1)', 'MQA (1)'),
  barWeights: T('pesi*', 'weights*'),
  weightsNote: T(
    '* Pesi: dimensione nominale del modello (7 o 70 miliardi) per 2 byte, per confronto; il numero esatto di parametri è un po’ diverso.',
    '* Weights: nominal size of the model (7 or 70 billion) times 2 bytes, for comparison; the exact parameter count is a bit different.',
  ),
  beyondContext: T(
    'Oltre i 4096 token su cui è stato addestrato Llama 2 il calcolo è un’ipotesi: la formula della memoria vale comunque.',
    'Beyond the 4096 tokens Llama 2 was trained on this is a what-if: the memory formula still holds.',
  ),
  model: T('Modello', 'Model'),
  heads: T('Teste K/V', 'K/V heads'),
  precision: T('Precisione della cache', 'Cache precision'),
  contextLen: T('Contesto n (token)', 'Context n (tokens)'),
  batch: T('Batch B (sequenze)', 'Batch B (sequences)'),
  bitsOption: T('{b} bit', '{b} bits'),
  stepsGroup: T('Generazione', 'Generation'),
  regime: {
    small: {
      label: T('Cache piccola', 'Small cache'),
      hint: T('Meno di un quarto dei pesi (nominali).', 'Less than a quarter of the (nominal) weights.'),
    },
    large: {
      label: T('Cache grande', 'Large cache'),
      hint: T('Tra un quarto e il totale dei pesi (nominali).', 'Between a quarter of the (nominal) weights and all of them.'),
    },
    dominant: {
      label: T('La cache domina', 'The cache dominates'),
      hint: T('La cache pesa quanto i pesi (nominali) o più.', 'The cache weighs as much as the (nominal) weights or more.'),
    },
  } satisfies Record<MemoryRegime, { label: LangText; hint: LangText }>,
  legendNoCache: T('Cella piena: riga K/V ricalcolata, senza cache', 'Filled cell: K/V row computed, without cache'),
  legendCache: T('Cella piena: riga K/V calcolata, con cache', 'Filled cell: K/V row computed, with cache'),
  legendCached: T('Cella tratteggiata: riga letta dalla cache, nessun calcolo', 'Dashed cell: row read from the cache, no computation'),
  legendBars: T('Barre colorate: dimensione della cache a confronto', 'Colored bars: cache size compared'),
  legendWeightsBar: T('Barra scura in fondo: pesi nominali del modello', 'Dark bar at the bottom: nominal weights of the model'),
  howToReadEasy: {
    it: 'Ogni riga delle due griglie è un token della frase, ogni colonna è un passo. Premi «Un passo» per generare un token alla volta. Senza cache, a ogni passo si ricalcolano tutte le righe K e V dei token già visti (colonna tutta piena); con la cache si calcola solo la riga nuova e le altre si leggono dalla memoria (celle tratteggiate). Il grafico accumula il lavoro: una parabola contro una retta. Le barre in basso mostrano quanto occupa la cache di una configurazione reale e quanto la ridurrebbero la condivisione delle teste K/V (GQA, MQA).',
    en: 'Each row of the two grids is a token of the sentence, each column is a step. Press “One step” to generate one token at a time. Without a cache, every step recomputes all the K and V rows of the tokens already seen (a fully filled column); with the cache only the new row is computed and the others are read from memory (dashed cells). The plot accumulates the work: a parabola against a straight line. The bars at the bottom show how much a real configuration’s cache takes and how much sharing the K/V heads (GQA, MQA) would reduce it.',
  } as LangText,

  // ---- medium
  part: T('Tecnica', 'Technique'),
  partLora: T('LoRA', 'LoRA'),
  partQuant: T('Quantizzazione', 'Quantization'),
  mapTarget: T('Aggiornamento da approssimare', 'Update to approximate'),
  mapApprox: T('Approssimazione di rango {r}', 'Rank-{r} approximation'),
  mapAria: T(
    'Mappa di colori della matrice 64 per 64 «{name}»: blu per i valori negativi, rosso per i positivi.',
    'Color map of the 64 by 64 matrix “{name}”: blue for negative values, red for positive ones.',
  ),
  singularTitle: T('Valori singolari dell’aggiornamento', 'Singular values of the update'),
  singularAria: T(
    'Primi 8 valori singolari: i primi {r} sono quelli tenuti dall’approssimazione di rango {r}.',
    'First 8 singular values: the first {r} are the ones kept by the rank-{r} approximation.',
  ),
  errorTitle: T('Errore relativo e rango', 'Relative error and rank'),
  errorX: T('rango r', 'rank r'),
  errorY: T('errore relativo', 'relative error'),
  errorAria: T(
    'Errore relativo dell’approssimazione di rango r: {e} per r = {r}.',
    'Relative error of the rank-r approximation: {e} at r = {r}.',
  ),
  errorSeries: T('errore', 'error'),
  rank: T('Rango r', 'Rank r'),
  loraNote: T(
    'Non è un addestramento: la SVD troncata dà il meglio che qualunque aggiornamento di rango r possa fare (Eckart–Young), cioè un limite inferiore per l’errore di LoRA.',
    'This is not training: the truncated SVD gives the best any rank-r update can do (Eckart–Young), that is a lower bound for the error of LoRA.',
  ),
  histTitle: T('Pesi prima e dopo', 'Weights before and after'),
  histAria: T(
    'Istogramma di 256 pesi (barre) e dei pesi quantizzati (linea) con {scales} fattori di scala; {out} pesi sono fuori dal grafico.',
    'Histogram of 256 weights (bars) and of the quantized weights (line) with {scales} scale factors; {out} weights are outside the chart.',
  ),
  histX: T('valore del peso', 'weight value'),
  histY: T('numero di pesi', 'number of weights'),
  histOutside: T(
    '{n} pesi sono fuori dal grafico (oltre ±0.1); il più grande vale {max}.',
    '{n} weights are outside the chart (beyond ±0.1); the largest is {max}.',
  ),
  histNoOutside: T('Tutti i pesi sono dentro il grafico (il più grande vale {max}).', 'All the weights are inside the chart (the largest is {max}).'),
  histDense: T('Livelli più fitti di un pixel: non disegnati (passo {step}).', 'Levels closer than a pixel: not drawn (spacing {step}).'),
  errBarsTitle: T('Errore sui pesi normali', 'Error on the ordinary weights'),
  errBarsAria: T(
    'Errore relativo sui pesi normali: {a} con una sola scala, {b} con gruppi di {g}.',
    'Relative error on the ordinary weights: {a} with a single scale, {b} with groups of {g}.',
  ),
  barTensor: T('una sola scala', 'one scale'),
  barGroup: T('gruppi di {g}', 'groups of {g}'),
  bits: T('Bit', 'Bits'),
  scaleMode: T('Fattore di scala', 'Scale factor'),
  perTensor: T('per tensore', 'per tensor'),
  perGroup: T('per gruppo', 'per group'),
  groupSize: T('Dimensione del gruppo', 'Group size'),
  outliers: T('Outlier', 'Outliers'),
  outliersOn: T('presenti', 'present'),
  outliersOff: T('assenti', 'absent'),
  loraRegime: {
    good: {
      label: T('Approssimazione buona', 'Good approximation'),
      hint: T('Errore relativo sotto il 10%.', 'Relative error below 10%.'),
    },
    partial: {
      label: T('Approssimazione parziale', 'Partial approximation'),
      hint: T('Errore relativo tra il 10% e il 50%.', 'Relative error between 10% and 50%.'),
    },
    poor: {
      label: T('Rango troppo basso', 'Rank too low'),
      hint: T('Errore relativo almeno del 50%.', 'Relative error of at least 50%.'),
    },
  } satisfies Record<LoraRegime, { label: LangText; hint: LangText }>,
  quantRegime: {
    good: {
      label: T('Quantizzazione fedele', 'Faithful quantization'),
      hint: T('Errore sui pesi normali sotto il 5%.', 'Error on the ordinary weights below 5%.'),
    },
    degraded: {
      label: T('Quantizzazione degradata', 'Degraded quantization'),
      hint: T('Errore sui pesi normali tra il 5% e il 50%.', 'Error on the ordinary weights between 5% and 50%.'),
    },
    broken: {
      label: T('Quantizzazione rotta', 'Broken quantization'),
      hint: T('Errore sui pesi normali di almeno il 50%.', 'Error on the ordinary weights of at least 50%.'),
    },
  } satisfies Record<QuantRegime, { label: LangText; hint: LangText }>,
  legendMapTarget: T('Mappe: blu = valori negativi, rosso = positivi, bianco = zero', 'Maps: blue = negative values, red = positive, white = zero'),
  legendKeptSigma: T('Barre colorate: valori singolari tenuti dal rango r', 'Colored bars: singular values kept by rank r'),
  legendDroppedSigma: T('Barre grigie: valori singolari scartati', 'Gray bars: singular values dropped'),
  legendHist: T('Barre: istogramma dei pesi originali', 'Bars: histogram of the original weights'),
  legendQuant: T('Linea: istogramma dei pesi quantizzati', 'Line: histogram of the quantized weights'),
  legendTickA: T('Tacche, prima riga: livelli del tensore (o di un gruppo tipico)', 'Ticks, first row: levels of the tensor (or of a typical group)'),
  legendTickB: T('Tacche, seconda riga: livelli del gruppo con la scala maggiore', 'Ticks, second row: levels of the group with the largest scale'),
  legendErrBars: T('Barre in basso, colorate: errore sui pesi normali (outlier esclusi) con la modalità scelta', 'Bottom bars, colored: error on the ordinary weights (outliers left out) with the chosen mode'),
  legendErrBarsOther: T('Barre in basso, grigie: errore con l’altra modalità', 'Bottom bars, gray: error with the other mode'),
  howToReadLora: {
    it: 'In alto la matrice ΔW da approssimare (64 × 64: un segnale di rango 4 più un po’ di rumore) e la sua migliore approssimazione di rango r. I valori singolari dicono quanta «energia» porta ogni direzione: quattro sono grandi, il resto è rumore. L’errore relativo è ‖ΔW − ΔWᵣ‖ diviso ‖ΔW‖ (norma di Frobenius) e cala di colpo fino a r = 4, poi quasi si ferma. Il conteggio mostra quanti parametri servono a B e A rispetto a ΔW intera.',
    en: 'At the top the matrix ΔW to approximate (64 × 64: a rank-4 signal plus a little noise) and its best rank-r approximation. The singular values say how much “energy” each direction carries: four are large, the rest is noise. The relative error is ‖ΔW − ΔWᵣ‖ divided by ‖ΔW‖ (Frobenius norm) and drops sharply up to r = 4, then almost stops. The count shows how many parameters B and A need compared with the full ΔW.',
  } as LangText,
  howToReadQuant: {
    it: 'Le barre sono l’istogramma dei 256 pesi originali (zoom tra −0.1 e 0.1), la linea è l’istogramma degli stessi pesi dopo la quantizzazione: i pesi si ammassano sui livelli. Le tacche sotto l’asse sono i livelli disponibili. Con un solo fattore di scala il più grande degli outlier decide il passo tra i livelli; con i gruppi solo i gruppi che contengono un outlier hanno un passo largo. Le barre in basso confrontano l’errore sui pesi normali (gli outlier sono esclusi dal confronto).',
    en: 'The bars are the histogram of the 256 original weights (zoomed between −0.1 and 0.1), the line is the histogram of the same weights after quantization: the weights pile up on the levels. The ticks under the axis are the available levels. With a single scale factor the largest outlier decides the spacing between levels; with groups only the groups that contain an outlier have a wide spacing. The bottom bars compare the error on the ordinary weights (the outliers are left out of the comparison).',
  } as LangText,

  // ---- hard
  scatterTitle: T('Token e router', 'Tokens and router'),
  scatterAria: T(
    '48 token nel piano, ciascuno assegnato a {k} esperti su 4; i carichi sono {loads}; {dropped} assegnazioni scartate.',
    '48 tokens in the plane, each assigned to {k} of 4 experts; the loads are {loads}; {dropped} assignments dropped.',
  ),
  loadTitle: T('Carico per esperto', 'Load per expert'),
  loadAria: T(
    'Carico di ogni esperto (assegnazioni): {loads}; capacità {cap} per esperto.',
    'Load of each expert (assignments): {loads}; capacity {cap} per expert.',
  ),
  fpTitle: T('Frazione dei token e probabilità media', 'Share of tokens and mean probability'),
  fpAria: T(
    'Per ogni esperto, la frazione di assegnazioni f e la probabilità media del router P: ideale 25%.',
    'For each expert, the share of assignments f and the router’s mean probability P: ideal 25%.',
  ),
  expert: T('esperto {i}', 'expert {i}'),
  topK: T('Esperti per token k', 'Experts per token k'),
  capacityFactor: T('Fattore di capacità', 'Capacity factor'),
  balance: T('Bilanciamento', 'Balancing'),
  balanceOn: T('attivo', 'on'),
  balanceOff: T('spento', 'off'),
  balanceNote: T(
    'Con «attivo» il bias del router è stato ottimizzato con 80 passi di discesa del gradiente sulla perdita di bilanciamento (f trattata come costante, come in Switch Transformer).',
    'With “on” the router bias has been optimized with 80 gradient-descent steps on the balancing loss (f treated as a constant, as in the Switch Transformer).',
  ),
  moeRegime: {
    balanced: {
      label: T('Carico equilibrato', 'Balanced load'),
      hint: T('Nessuna assegnazione scartata; l’esperto più carico ha al più il 25% in più del carico ideale.', 'No assignment dropped; the busiest expert has at most 25% more than the ideal load.'),
    },
    uneven: {
      label: T('Carico squilibrato', 'Uneven load'),
      hint: T('Nessuno scarto, ma l’esperto più carico supera il carico ideale di oltre il 25%.', 'Nothing dropped, but the busiest expert exceeds the ideal load by more than 25%.'),
    },
    dropping: {
      label: T('Token scartati', 'Tokens dropped'),
      hint: T('Qualche esperto è pieno: le assegnazioni in eccesso non vengono elaborate.', 'Some expert is full: the assignments in excess are not processed.'),
    },
  } satisfies Record<MoeRegime, { label: LangText; hint: LangText }>,
  legendExpert: T('Esperto {i}: forma e colore dei token che lo hanno come primo', 'Expert {i}: shape and color of the tokens that have it first'),
  mixtralNote: T(
    'Parametri di un modello come Mixtral 8x7B (8 esperti, 32 strati), contati dalla sua tabella dell’architettura: l’articolo riporta circa 47B totali e 13B attivi con top-2. Con k = 1 il numero attivo è un’ipotesi.',
    'Parameters of a model like Mixtral 8x7B (8 experts, 32 layers), counted from its architecture table: the paper reports about 47B total and 13B active with top-2. With k = 1 the active count is a what-if.',
  ),
  legendSecond: T('Anello: secondo esperto (con k = 2)', 'Ring: second expert (with k = 2)'),
  legendDropped: T('Tratteggiato: assegnazione scartata per capacità', 'Dashed: assignment dropped for capacity'),
  legendRegions: T('Puntini sullo sfondo: esperto scelto in quella zona', 'Dots in the background: expert chosen in that zone'),
  legendLoad: T('Primo grafico: barra = carico dell’esperto (nel suo colore); contorno tratteggiato = capacità', 'First chart: bar = load of the expert (in its color); dashed outline = capacity'),
  legendFp: T('Secondo grafico: barra = quota di assegnazioni f; contorno tratteggiato = probabilità media P (ideale 25%)', 'Second chart: bar = share of assignments f; dashed outline = mean router probability P (ideal 25%)'),
  fpCaption: T('Barra: quota di assegnazioni f. Contorno tratteggiato: probabilità media del router P. Ideale: 25% per entrambe.', 'Bar: share of assignments f. Dashed outline: mean router probability P. Ideal: 25% for both.'),
  howToReadMoe: {
    it: 'Ogni punto è un token nel piano. Il router assegna a ciascuno i k esperti con la probabilità più alta: la forma e il colore del punto sono il primo esperto, un anello attorno è il secondo. I puntini di sfondo mostrano quale esperto vincerebbe in ogni zona. Le barre contano le assegnazioni per esperto, il contorno tratteggiato è la capacità: le assegnazioni oltre quel limite sono scartate (forma tratteggiata e vuota). Il secondo grafico confronta la quota di assegnazioni f con la probabilità media P: la perdita di bilanciamento α · E · Σ f · P vale α quando entrambe sono 1/E.',
    en: 'Each dot is a token in the plane. The router gives each one the k experts with the highest probability: the dot’s shape and color are the first expert, a ring around it is the second. The background dots show which expert would win in each zone. The bars count the assignments per expert, the dashed outline is the capacity: assignments beyond that limit are dropped (dashed, empty shape). The second chart compares the share of assignments f with the mean probability P: the balancing loss α · E · Σ f · P equals α when both are 1/E.',
  } as LangText,
};
