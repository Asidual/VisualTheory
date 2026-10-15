import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Controlli', en: 'Controls' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // --- timeline
  timelineTitle: { it: 'Accuratezza top-1 su ImageNet-1K', en: 'Top-1 accuracy on ImageNet-1K' },
  blockTitle: { it: 'Il blocco del modello scelto', en: 'The block of the chosen model' },
  modelSlider: { it: 'Modello (in ordine di anno)', en: 'Model (by year)' },
  axisGroup: { it: 'Asse orizzontale', en: 'Horizontal axis' },
  axisYear: { it: 'Anno', en: 'Year' },
  axisParams: { it: 'Parametri', en: 'Parameters' },
  axisGflops: { it: 'GFLOPs', en: 'GFLOPs' },
  frontierGroup: { it: 'Frontiera di efficienza', en: 'Efficiency frontier' },
  frontierOn: { it: 'Mostra', en: 'Show' },
  frontierOff: { it: 'Nascondi', en: 'Hide' },
  chartXYear: { it: 'anno del primo rilascio', en: 'year of first release' },
  chartXParams: { it: 'parametri (milioni, scala log)', en: 'parameters (millions, log scale)' },
  chartXGflops: { it: 'GFLOPs per immagine (scala log)', en: 'GFLOPs per image (log scale)' },
  chartY: { it: 'top-1 (%)', en: 'top-1 (%)' },
  chartStrip: { it: 'senza accuratezza ImageNet', en: 'no ImageNet accuracy' },
  chartStripNoGflops: { it: 'LeNet-5: nessun GFLOPs in tabella', en: 'LeNet-5: no GFLOPs in the table' },
  chartAria: {
    it: 'Grafico a punti di {n} modelli. Asse orizzontale: {axis}; asse verticale: accuratezza top-1 su ImageNet-1K. Selezionato: {name}, {detail}.{frontier}',
    en: 'Scatter plot of {n} models. Horizontal axis: {axis}; vertical axis: top-1 accuracy on ImageNet-1K. Selected: {name}, {detail}.{frontier}',
  },
  chartFrontierAria: { it: ' Frontiera: {names}.', en: ' Frontier: {names}.' },
  detailImageNet: { it: '{year}, top-1 {acc}%, {params}M parametri', en: '{year}, top-1 {acc}%, {params}M parameters' },
  detailImageNetGflops: { it: '{year}, top-1 {acc}%, {params}M parametri, {gflops} GFLOPs', en: '{year}, top-1 {acc}%, {params}M parameters, {gflops} GFLOPs' },
  detailLeNet: { it: '{year}, circa 60 mila parametri, addestrata su MNIST e non su ImageNet', en: '{year}, about 60 thousand parameters, trained on MNIST and not on ImageNet' },
  previewHint: {
    it: 'Muovi il cursore: ogni punto è un modello addestrato su ImageNet. Nel laboratorio completo li confronti per parametri e costo e vedi il blocco di ciascuno.',
    en: 'Move the slider: every point is a model trained on ImageNet. In the full lab you compare them by parameters and cost and see each one’s block.',
  },
  previewCaption: { it: '{name} ({detail})', en: '{name} ({detail})' },

  // --- calculator
  sliderC: { it: 'Canali C (ingresso e uscita)', en: 'Channels C (input and output)' },
  sliderK: { it: 'Dimensione k del kernel', en: 'Kernel size k' },
  sliderN: { it: 'Numero L di conv 3×3 impilate', en: 'Number L of stacked 3×3 convs' },
  sliderCout: { it: 'Canali in uscita C′ (separabile)', en: 'Output channels C′ (separable)' },
  reductionGroup: { it: 'Larghezza del bottleneck', en: 'Bottleneck width' },
  biasGroup: { it: 'Conta i bias', en: 'Count the biases' },
  yes: { it: 'Sì', en: 'Yes' },
  no: { it: 'No', en: 'No' },
  calcATitle: { it: 'Una convoluzione grande o una pila di 3×3', en: 'One large convolution or a stack of 3×3' },
  calcBTitle: { it: 'Due conv 3×3 contro un bottleneck', en: 'Two 3×3 convs against a bottleneck' },
  calcCTitle: { it: 'Conv standard contro depthwise separabile', en: 'Standard conv against depthwise separable' },
  calcANote: { it: 'Il campo recettivo vale k per la singola e 2L + 1 per la pila.', en: 'The receptive field is k for the single one and 2L + 1 for the stack.' },
  calcBNote: { it: 'Bottleneck: C canali ridotti a C/2, C/4 o C/8 per la 3×3, poi riportati a C (convoluzioni 1×1, 3×3, 1×1).', en: 'Bottleneck: C channels reduced to C/2, C/4 or C/8 for the 3×3, then brought back to C (1×1, 3×3, 1×1 convolutions).' },
  calcCNote: { it: 'Depthwise k×k (un filtro per canale) e poi 1×1 per mescolare i canali.', en: 'Depthwise k×k (one filter per channel) then 1×1 to mix the channels.' },
  barSingle: { it: '1 conv {k}×{k}', en: '1 conv {k}×{k}' },
  barStack: { it: '{n} conv 3×3', en: '{n} conv 3×3' },
  barBasic: { it: '2 conv 3×3', en: '2 conv 3×3' },
  barBottleneck: { it: 'bottleneck', en: 'bottleneck' },
  barStandard: { it: 'conv {k}×{k}', en: 'conv {k}×{k}' },
  barSeparable: { it: 'separabile', en: 'separable' },
  barAriaA: {
    it: 'Parametri: una convoluzione {k}×{k} {single}, una pila di {n} convoluzioni 3×3 {stack}.',
    en: 'Parameters: one {k}×{k} convolution {single}, a stack of {n} 3×3 convolutions {stack}.',
  },
  barAriaB: {
    it: 'Parametri: due convoluzioni 3×3 {basic}, un bottleneck con larghezza C/{r} {bottleneck}.',
    en: 'Parameters: two 3×3 convolutions {basic}, a bottleneck with width C/{r} {bottleneck}.',
  },
  barAriaC: {
    it: 'Parametri: convoluzione standard {standard}, depthwise separabile {separable}.',
    en: 'Parameters: standard convolution {standard}, depthwise separable {separable}.',
  },
  statusSameField: { it: 'Stesso campo recettivo', en: 'Same receptive field' },
  statusSameFieldHint: { it: 'k = 2L + 1 = {k}: il confronto è alla pari.', en: 'k = 2L + 1 = {k}: a fair comparison.' },
  statusOtherField: { it: 'Campo recettivo diverso', en: 'Different receptive field' },
  statusOtherFieldHint: { it: 'La singola vede {k}×{k} pixel, la pila {r}×{r}.', en: 'The single one sees {k}×{k} pixels, the stack {r}×{r}.' },

  // --- efficiency
  sliderPhi: { it: 'Coefficiente composto φ', en: 'Compound coefficient φ' },
  frontierTitle: { it: 'Accuratezza e costo (frontiera)', en: 'Accuracy and cost (frontier)' },
  scalingTitle: { it: 'Scalatura composta di EfficientNet', en: 'EfficientNet compound scaling' },
  scalingNote: {
    it: 'Per ogni φ: la profondità cresce di α elevato a φ, la larghezza di β elevato a φ, la risoluzione di γ elevato a φ. β è un coefficiente di larghezza, non il β delle altre lezioni.',
    en: 'For each φ: depth grows by α to the power φ, width by β to the power φ, resolution by γ to the power φ. β is a width coefficient, not the β of the other lessons.',
  },
  barDepth: { it: 'profondità', en: 'depth' },
  barWidth: { it: 'larghezza', en: 'width' },
  barResolution: { it: 'risoluzione', en: 'resolution' },
  barFlops: { it: 'FLOPs', en: 'FLOPs' },
  scalingAria: {
    it: 'Moltiplicatori per φ = {phi}: profondità {depth}, larghezza {width}, risoluzione {resolution}, FLOPs {flops} (il valore nominale, 2 elevato a φ, è {nominal}).',
    en: 'Multipliers for φ = {phi}: depth {depth}, width {width}, resolution {resolution}, FLOPs {flops} (the nominal value, 2 to the power φ, is {nominal}).',
  },
  statusFrontier: { it: 'Sulla frontiera', en: 'On the frontier' },
  statusFrontierHint: { it: '{name}: nessun modello ha meno {cost} e più accuratezza.', en: '{name}: no model has less {cost} and more accuracy.' },
  statusDominated: { it: 'Battuto da un altro modello', en: 'Beaten by another model' },
  statusDominatedHint: { it: '{name}: esiste un modello con meno {cost} e più accuratezza.', en: '{name}: some model has less {cost} and more accuracy.' },
  statusNoFrontier: { it: 'Frontiera non definita', en: 'No frontier defined' },
  statusNoFrontierHint: { it: 'Scegli l’asse dei parametri o dei GFLOPs.', en: 'Choose the parameters or the GFLOPs axis.' },
  costGflops: { it: 'calcolo', en: 'compute' },
  costParams: { it: 'parametri', en: 'parameters' },
  statusNoImageNet: { it: 'Non addestrata su ImageNet', en: 'Not trained on ImageNet' },
  statusNoImageNetHint: { it: '{name} legge cifre MNIST: niente accuratezza top-1 su ImageNet.', en: '{name} reads MNIST digits: no top-1 accuracy on ImageNet.' },
  statusImageNet: { it: 'Modello ImageNet-1K', en: 'ImageNet-1K model' },
  statusImageNetHint: { it: 'Pesi torchvision {weights}.', en: 'torchvision weights {weights}.' },

  // --- legend
  legendDot: { it: 'punto: un modello addestrato su ImageNet', en: 'dot: a model trained on ImageNet' },
  legendSelected: { it: 'punto grande con anello: il modello scelto', en: 'big dot with a ring: the chosen model' },
  legendHollow: { it: 'punto vuoto: LeNet-5, addestrata su MNIST', en: 'hollow dot: LeNet-5, trained on MNIST' },
  legendFrontier: { it: 'linea a gradini: la frontiera di efficienza', en: 'step line: the efficiency frontier' },
  legendConv: { it: 'riquadro: convoluzione', en: 'box: convolution' },
  legendPool: { it: 'riquadro: pooling', en: 'box: pooling' },
  legendPlain: { it: 'riquadro: attivazione, normalizzazione, strato denso', en: 'box: activation, normalization, dense layer' },
  legendJoin: { it: 'riquadro o cerchio: somma o concatenazione', en: 'box or circle: addition or concatenation' },
  legendSkip: { it: 'linea tratteggiata: l’ingresso salta il blocco (scorciatoia)', en: 'dashed line: the input skips the block (shortcut)' },
  legendBarBase: { it: 'barra: parametri del progetto di partenza', en: 'bar: parameters of the starting design' },
  legendBarAlt: { it: 'barra: parametri del progetto economico', en: 'bar: parameters of the economical design' },
  legendBarDim: { it: 'barra: di quanto cresce una dimensione (profondità, larghezza, risoluzione)', en: 'bar: how much one dimension grows (depth, width, resolution)' },
  legendBarFlops: { it: 'barra: di quanto crescono le operazioni (contorno tratteggiato: valore nominale, 2 elevato a φ)', en: 'bar: how much the operations grow (dashed outline: nominal value, 2 to the power φ)' },
  howEasy: {
    it: 'Ogni punto è un modello: più in alto, più accurato. L’asse orizzontale è l’anno oppure, in scala logaritmica, i parametri o i GFLOPs. Il cursore sceglie il modello; sotto il grafico, il suo blocco: dall’alto, l’ingresso, i riquadri in ordine di calcolo e, se c’è, la scorciatoia. In una striscia sotto il grafico sta LeNet-5, che non ha un numero ImageNet.',
    en: 'Every point is a model: higher means more accurate. The horizontal axis is the year or, on a log scale, the parameters or the GFLOPs. The slider chooses the model; under the chart, its block: from the top, the input, the boxes in order of computation and, if present, the shortcut. In a strip under the chart sits LeNet-5, which has no ImageNet number.',
  },
  howMedium: {
    it: 'Ogni coppia di barre confronta due progetti con lo stesso scopo: la lunghezza è il numero di parametri (il valore è scritto a destra, in milioni sopra un milione). Nel primo confronto, se k = 2L + 1, i due progetti vedono la stessa porzione d’immagine. Meno pesi non significano meno calcolo né meno accuratezza: qui si contano solo i pesi.',
    en: 'Each pair of bars compares two designs with the same purpose: the length is the number of parameters (the value is written at the right, in millions above one million). In the first comparison, if k = 2L + 1, the two designs see the same part of the image. Fewer weights do not mean less compute nor less accuracy: here only the weights are counted.',
  },
  howHard: {
    it: 'Nel grafico in alto, più a sinistra è più economico e più in alto è più accurato: la linea a gradini unisce i modelli che nessun altro batte su entrambi. Le barre in basso mostrano di quanto φ fa crescere profondità, larghezza, risoluzione e FLOPs; il contorno tratteggiato è il valore nominale, 2 elevato a φ. Sigle: MNet = MobileNet; B0, B4, B7 = EfficientNet.',
    en: 'In the chart above, further left is cheaper and higher is more accurate: the step line joins the models that no other model beats on both. The bars below show how much φ grows depth, width, resolution and FLOPs; the dashed outline is the nominal value, 2 to the power φ. Labels: MNet = MobileNet; B0, B4, B7 = EfficientNet.',
  },
  notTable: {
    it: 'Fonte: documentazione di torchvision, pesi IMAGENET1K_V1, consultata il 14/10/2026. Torchvision ha riaddestrato i modelli: i numeri differiscono un poco da quelli degli articoli.',
    en: 'Source: torchvision documentation, IMAGENET1K_V1 weights, accessed on 2026-10-14. torchvision retrained the models: the numbers differ a little from those in the papers.',
  },
  readoutValue: { it: '—', en: '—' },
} as const;
