import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/*
 * Notes on the writing rules: `.lab-subtitle` headings are uppercase, so they contain no Greek letters (they would
 * turn into Latin capitals); no underscore subscripts in plain text (Unicode subscripts or words); EN in American
 * English; Readout labels are TeX and kept short.
 */
export const strings = {
  // ---- Loading ----------------------------------------------------------------------------------
  loading: { it: 'Carico i modelli addestrati…', en: 'Loading the trained models…' },
  loadError: { it: 'Non riesco a caricare i modelli addestrati.', en: 'Could not load the trained models.' },
  retry: { it: 'Riprova', en: 'Try again' },
  waiting: { it: 'In attesa dei dati…', en: 'Waiting for the data…' },

  // ---- Section titles (uppercase in the CSS: no Greek letters here) -------------------------------
  mapTitle: { it: 'Spazio latente', en: 'Latent space' },
  decodedTitle: { it: 'Immagine decodificata', en: 'Decoded image' },
  moveTitle: { it: 'Muovi il cursore', en: 'Move the cursor' },
  interpTitle: { it: 'Interpolazione tra A e B', en: 'Interpolation from A to B' },
  priorTitle: { it: 'Campioni dal prior', en: 'Samples from the prior' },
  curvesTitle: { it: 'Addestramento di questo modello', en: 'Training of this model' },
  statusTitle: { it: 'Stato', en: 'Status' },
  readoutTitle: { it: 'Misure', en: 'Measurements' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  panelTitle: { it: 'Codifica una cifra', en: 'Encode a digit' },
  modelTitle: { it: 'Modello', en: 'Model' },

  // ---- Controls -----------------------------------------------------------------------------------
  viewMap: { it: 'Mappa', en: 'Map' },
  viewGrid: { it: 'Griglia 9 × 9', en: '9 × 9 grid' },
  viewLabel: { it: 'Vista', en: 'View' },
  focusLabel: { it: 'Evidenzia la classe', en: 'Highlight class' },
  focusAll: { it: 'Tutte', en: 'All' },
  focusClass: { it: 'Evidenzia solo la classe {c}', en: 'Highlight only class {c}' },
  focusAllAria: { it: 'Mostra tutte le classi', en: 'Show all classes' },
  z1: { it: 'z₁ (orizzontale)', en: 'z₁ (horizontal)' },
  z2: { it: 'z₂ (verticale)', en: 'z₂ (vertical)' },
  t: { it: 't (posizione tra A e B)', en: 't (position from A to B)' },
  pickA: { it: 'Cifra A (partenza)', en: 'Digit A (start)' },
  pickB: { it: 'Cifra B (arrivo)', en: 'Digit B (end)' },
  pickDigit: { it: 'Cifra da codificare', en: 'Digit to encode' },
  pickClass: { it: 'Classe {c}', en: 'Class {c}' },
  nextExample: { it: 'Altro esempio ({k}/{n})', en: 'Another example ({k}/{n})' },
  nextExampleAria: { it: 'Passa a un altro esempio della classe {c}: ora il numero {k} di {n}', en: 'Switch to another example of class {c}: now number {k} of {n}' },
  newSamples: { it: 'Nuovi campioni', en: 'New samples' },
  drawAgain: { it: 'Estrai ε di nuovo', en: 'Draw ε again' },
  betaButton: { it: 'β = {beta}', en: 'β = {beta}' },
  betaAria: { it: 'Modello con β = {beta}', en: 'Model with β = {beta}' },

  // ---- Plane and grid ------------------------------------------------------------------------------
  planeAria: {
    it: 'Piano latente con {n} cifre di test codificate, un punto per cifra, colorate per classe. Il cursore è in z = ({z1}, {z2}). Frecce per muoverlo.',
    en: 'Latent plane with {n} encoded test digits, one dot each, colored by class. The cursor is at z = ({z1}, {z2}). Arrow keys move it.',
  },
  planeAriaStatic: {
    it: 'Piano latente con {n} cifre di test codificate, colorate per classe. La retta va da A a B; il cerchio indica t = {t}.',
    en: 'Latent plane with {n} encoded test digits, colored by class. The line goes from A to B; the ring marks t = {t}.',
  },
  gridAria: {
    it: 'Griglia 9 per 9 di immagini decodificate su un reticolo regolare del piano latente, da z₁ = {lo} a {hi} e da z₂ = {lo} a {hi}. La cella scelta è quella del cursore.',
    en: 'A 9 by 9 grid of images decoded on a regular lattice of the latent plane, from z₁ = {lo} to {hi} and from z₂ = {lo} to {hi}. The chosen cell is the cursor’s.',
  },
  gridHint: {
    it: 'Ogni cella è la decodifica del suo centro. Tocca o fai clic su una cella per portarci il cursore; con gli slider scegli una cella alla volta.',
    en: 'Each cell is the decoding of its center. Tap or click a cell to move the cursor there; with the sliders you can move one cell at a time.',
  },
  mapHint: {
    it: 'Trascina sulla mappa, oppure usa gli slider o le frecce (Maiusc per passi più lunghi).',
    en: 'Drag on the map, or use the sliders or the arrow keys (Shift for longer steps).',
  },
  decodedAria: { it: 'Immagine 28 per 28 decodificata in z = ({z1}, {z2})', en: '28 by 28 image decoded at z = ({z1}, {z2})' },
  decodedCaption: { it: 'Decoder in z = ({z1}, {z2})', en: 'Decoder at z = ({z1}, {z2})' },

  // ---- Status -----------------------------------------------------------------------------------
  statusOn: { it: 'Sui dati', en: 'On the data' },
  statusOnHint: {
    it: 'C’è un punto a meno di {d} dal cursore: il decoder ha imparato questa regione.',
    en: 'There is a dot within {d} of the cursor: the decoder learned this region.',
  },
  statusNear: { it: 'Vicino ai dati', en: 'Near the data' },
  statusNearHint: {
    it: 'Il punto più vicino è a {d}: l’immagine è un’interpolazione fra cifre note.',
    en: 'The nearest dot is {d} away: the image is an interpolation between known digits.',
  },
  statusFar: { it: 'Lontano dai dati', en: 'Far from the data' },
  statusFarHint: {
    it: 'Il punto più vicino è a {d}: il decoder ha visto poco o niente qui, quindi l’immagine è un’estrapolazione.',
    en: 'The nearest dot is {d} away: the decoder saw little or nothing here, so the image is an extrapolation.',
  },
  statusPath: { it: 'Retta A → B', en: 'Line A → B' },
  statusPathHint: {
    it: 'Metà strada: la decodifica ha {lat} pixel sopra metà intensità, la dissolvenza {px}.',
    en: 'Halfway: the decoding has {lat} pixels above half intensity, the cross-fade {px}.',
  },
  statusPathEnds: {
    it: 'Agli estremi la dissolvenza è la cifra vera, mentre il decoder ne dà la ricostruzione.',
    en: 'At the ends the cross-fade is the real digit, while the decoder gives its reconstruction.',
  },
  statusPathMiddle: {
    it: 'In questo punto la decodifica ha {lat} pixel sopra metà intensità, la dissolvenza {px}.',
    en: 'At this point the decoding has {lat} pixels above half intensity, the cross-fade {px}.',
  },
  statusLow: { it: 'β piccolo: nitido, ma con buchi', en: 'Small β: sharp, but with holes' },
  statusLowHint: {
    it: 'Quasi un autoencoder: lo spazio è stirato e tra i gruppi di punti restano zone vuote.',
    en: 'Almost a plain autoencoder: the space is stretched and empty regions remain between the clusters of dots.',
  },
  statusStandard: { it: 'β = 1: il VAE standard', en: 'β = 1: the standard VAE' },
  statusStandardHint: {
    it: 'Compromesso: i punti riempiono il cerchio del prior e le immagini cambiano in modo continuo.',
    en: 'A compromise: the dots fill the prior’s circle and the images change continuously.',
  },
  statusHigh: { it: 'β grande: sfocato, classi sovrapposte', en: 'Large β: blurry, overlapping classes' },
  statusHighHint: {
    it: 'Il KL è schiacciato verso zero: il decoder usa poco z e le immagini somigliano a una media.',
    en: 'The KL is squeezed toward zero: the decoder relies little on z and the images look like an average.',
  },

  // ---- Readout labels (TeX) ------------------------------------------------------------------
  rdZ1: { it: 'z_1', en: 'z_1' },
  rdZ2: { it: 'z_2', en: 'z_2' },
  rdNorm: { it: String.raw`\lVert\mathbf{z}\rVert`, en: String.raw`\lVert\mathbf{z}\rVert` },
  rdNeighbours: { it: String.raw`\text{5 vicini}`, en: String.raw`\text{5 nearest}` },
  rdDistance: { it: String.raw`\text{dist. punto}`, en: String.raw`\text{dot dist.}` },
  rdT: { it: 't', en: 't' },
  rdAB: { it: String.raw`\lVert\mathbf{z}_B-\mathbf{z}_A\rVert`, en: String.raw`\lVert\mathbf{z}_B-\mathbf{z}_A\rVert` },
  rdBrightLatent: { it: String.raw`n_{\text{lat}}`, en: String.raw`n_{\text{lat}}` },
  rdBrightPixel: { it: String.raw`n_{\text{px}}`, en: String.raw`n_{\text{px}}` },
  rdBeta: { it: String.raw`\beta`, en: String.raw`\beta` },
  rdRecon: { it: String.raw`\text{ricostr.}`, en: String.raw`\text{recon.}` },
  rdKl: { it: String.raw`D_{\mathrm{KL}}`, en: String.raw`D_{\mathrm{KL}}` },
  rdInside: { it: String.raw`\text{dentro cerchio}`, en: String.raw`\text{in circle}` },
  rdSeparation: { it: String.raw`\text{classi, 5 vicini}`, en: String.raw`\text{classes, 5-NN}` },
  none: { it: '—', en: '—' },
  readoutHintEasy: {
    it: '«5 vicini»: la classe più frequente tra i 5 punti più vicini al cursore, con quanti su 5. «dist. punto»: distanza dal punto più vicino.',
    en: '“5 nearest”: the most frequent class among the 5 dots closest to the cursor, with how many out of 5. “dot dist.”: distance to the nearest dot.',
  },
  readoutHintMedium: {
    it: 'Le ultime due righe contano i pixel sopra metà intensità (> 0.5): nell’immagine decodificata (lat) e nella dissolvenza (px) al valore di t scelto.',
    en: 'The last two rows count the pixels above half intensity (> 0.5): in the decoded image (lat) and in the cross-fade (px) at the chosen t.',
  },
  readoutHintHard: {
    it: 'Ricostruzione e KL: nat per immagine sul test intero. «dentro cerchio»: quota dei {n} punti con ‖z‖ < 2. «classi, 5 vicini»: quante volte il voto dei 5 punti più vicini a ciascun punto indovina la sua classe.',
    en: 'Reconstruction and KL: nats per image on the whole test set. “in circle”: share of the {n} dots with ‖z‖ < 2. “classes, 5-NN”: how often the vote of the 5 dots nearest to each dot guesses its class.',
  },

  // ---- Interpolation -------------------------------------------------------------------------------
  stripLatent: { it: 'Decodifica lungo la retta nello spazio latente', en: 'Decoding along the straight line in latent space' },
  stripPixel: { it: 'Dissolvenza incrociata dei pixel', en: 'Pixel cross-fade' },
  stripLatentAria: { it: 'Nove immagini decodificate da t = 0 a t = 1 lungo la retta tra A e B nello spazio latente', en: 'Nine decoded images from t = 0 to t = 1 along the straight line between A and B in latent space' },
  stripPixelAria: { it: 'Nove immagini da t = 0 a t = 1: media pesata dei pixel di A e di B', en: 'Nine images from t = 0 to t = 1: the weighted average of the pixels of A and B' },
  stripHint: { it: 'Tocca un’immagine delle strisce per portare t lì (le nove posizioni sono t = 0, 0.125, …, 1).', en: 'Tap an image of the strips to move t there (the nine positions are t = 0, 0.125, …, 1).' },
  imgLatentAt: { it: 'Decoder a t = {t}', en: 'Decoder at t = {t}' },
  imgPixelAt: { it: 'Dissolvenza a t = {t}', en: 'Cross-fade at t = {t}' },
  imgOriginalA: { it: 'A (originale)', en: 'A (original)' },
  imgOriginalB: { it: 'B (originale)', en: 'B (original)' },
  markA: { it: 'A', en: 'A' },
  markB: { it: 'B', en: 'B' },

  // ---- Prior samples ---------------------------------------------------------------------------
  priorAria: { it: '16 immagini decodificate da punti z estratti dal prior N(0, I), estrazione numero {k}', en: '16 images decoded from points z drawn from the prior N(0, I), draw number {k}' },
  priorHint: {
    it: 'Sono i 16 punti z ~ N(0, I) con seme fisso, estrazione {k}: gli stessi per i tre modelli. Compaiono sulla mappa come anelli.',
    en: 'These are 16 points z ~ N(0, I) with a fixed seed, draw {k}: the same for the three models. They appear on the map as rings.',
  },

  // ---- Reparameterization panel ----------------------------------------------------------------
  panelIntro: {
    it: 'L’encoder non dà un punto ma una gaussiana N(μ, σ²). Si estrae ε ~ N(0, I) con un seme fisso e si calcola z = μ + σ ⊙ ε: il caso entra solo da ε, quindi i gradienti possono arrivare a μ e σ.',
    en: 'The encoder does not give a point but a Gaussian N(μ, σ²). We draw ε ~ N(0, I) with a fixed seed and compute z = μ + σ ⊙ ε: chance enters only through ε, so gradients can reach μ and σ.',
  },
  panelOriginal: { it: 'Cifra x', en: 'Digit x' },
  panelDecoded: { it: 'Decodifica di z', en: 'Decoded from z' },
  panelOriginalAria: { it: 'La cifra di test {c} da codificare', en: 'The test digit {c} to encode' },
  panelDecodedAria: { it: 'Immagine decodificata dal punto z estratto', en: 'Image decoded from the drawn point z' },
  zoomAria: {
    it: 'Zoom attorno a μ: le ellissi a 1σ e 2σ di N(μ, σ²) e il punto estratto z. Finestra larga {w}, mappa larga {W}.',
    en: 'Zoom around μ: the 1σ and 2σ ellipses of N(μ, σ²) and the drawn point z. The window is {w} wide, the map is {W} wide.',
  },
  zoomCaption: {
    it: 'Zoom: la finestra è larga {w}, tutta la mappa {W}. Ellisse piena: 1σ; tratteggiata: 2σ; croce: μ; punto: z.',
    en: 'Zoom: the window is {w} wide, the whole map {W}. Solid ellipse: 1σ; dashed: 2σ; cross: μ; dot: z.',
  },
  valMu: { it: String.raw`\boldsymbol{\mu}`, en: String.raw`\boldsymbol{\mu}` },
  valSigma: { it: String.raw`\boldsymbol{\sigma}`, en: String.raw`\boldsymbol{\sigma}` },
  valEps: { it: String.raw`\boldsymbol{\varepsilon}`, en: String.raw`\boldsymbol{\varepsilon}` },
  valZ: { it: String.raw`\mathbf{z}`, en: String.raw`\mathbf{z}` },
  valRecon: { it: String.raw`-\log p(\mathbf{x}\mid\mathbf{z})`, en: String.raw`-\log p(\mathbf{x}\mid\mathbf{z})` },
  valKl: { it: String.raw`D_{\mathrm{KL}}(q\,\|\,p)`, en: String.raw`D_{\mathrm{KL}}(q\,\|\,p)` },
  valNegElbo: { it: String.raw`-\mathrm{ELBO}`, en: String.raw`-\mathrm{ELBO}` },
  valHint: {
    it: 'Ricostruzione e KL in nat per immagine; −ELBO è la loro somma (con β = 1). Con z = μ la ricostruzione varrebbe {atMean}.',
    en: 'Reconstruction and KL in nats per image; −ELBO is their sum (with β = 1). With z = μ the reconstruction would be {atMean}.',
  },

  // ---- Training curves --------------------------------------------------------------------------
  curveRecon: { it: 'Ricostruzione (nat per immagine)', en: 'Reconstruction (nats per image)' },
  curveKl: { it: 'KL (nat per immagine)', en: 'KL (nats per image)' },
  curveAria: { it: '{title} per epoca, da {a} a {b}', en: '{title} per epoch, from {a} to {b}' },
  curveTest: { it: 'test', en: 'test' },
  curveTrain: { it: 'addestramento', en: 'training' },
  curveEpoch: { it: 'epoca', en: 'epoch' },
  trainSummary: {
    it: 'β = {beta}, {epochs} epoche, Adam. Sul test: ricostruzione {recon} nat, KL {kl} nat, −ELBO {elbo} nat, funzione obiettivo {obj} nat. Decoder salvato in int8 (un fattore di scala), identico nel browser.',
    en: 'β = {beta}, {epochs} epochs, Adam. On the test set: reconstruction {recon} nats, KL {kl} nats, −ELBO {elbo} nats, objective {obj} nats. The decoder is stored as int8 (one scale factor) and is identical in the browser.',
  },

  // ---- Preview ------------------------------------------------------------------------------------
  previewHint: {
    it: 'Trascina sul piano: ogni punto (z₁, z₂) è decodificato in una cifra. Slider: z₁.',
    en: 'Drag on the plane: every point (z₁, z₂) is decoded into a digit. Slider: z₁.',
  },
  previewCaption: {
    it: 'z = ({z1}, {z2}): i punti vicini sono cifre di test codificate qui.',
    en: 'z = ({z1}, {z2}): the dots nearby are test digits encoded here.',
  },

  // ---- Legend -----------------------------------------------------------------------------------
  legendClasses: { it: 'Colore del punto: classe della cifra (0–9, vedi i pulsanti «Evidenzia»)', en: 'Dot color: class of the digit (0–9, see the “Highlight” buttons)' },
  legendPrior: { it: 'Cerchio di raggio 2: contiene circa l’86% della massa del prior N(0, I)', en: 'Circle of radius 2: holds about 86% of the mass of the prior N(0, I)' },
  legendCursor: { it: 'Cursore: il punto z che il decoder disegna', en: 'Cursor: the point z that the decoder draws' },
  legendLine: { it: 'Retta A–B (A e B sono le medie μ delle due cifre)', en: 'Line A–B (A and B are the means μ of the two digits)' },
  legendRing: { it: 'Anello: campione z estratto dal prior', en: 'Ring: sample z drawn from the prior' },
  legendInk: { it: 'Immagini: inchiostro bianco su nero, come in MNIST', en: 'Images: white ink on black, as in MNIST' },
  credit: {
    it: 'Le cifre sono del dataset MNIST (LeCun, Cortes, Burges). Tre piccoli VAE con spazio latente a 2 dimensioni, addestrati con NumPy (seme fisso 8101); nel browser gira solo il decoder.',
    en: 'The digits are from the MNIST dataset (LeCun, Cortes, Burges). Three small VAEs with a 2-dimensional latent space, trained with NumPy (fixed seed 8101); only the decoder runs in the browser.',
  },
  howToRead: {
    it: 'Ogni punto della mappa è una cifra di test che l’encoder ha trasformato in due numeri (z₁, z₂), colorata per classe. Il cursore sceglie un punto z e il decoder lo trasforma in un’immagine 28 × 28. Dove ci sono molti punti dello stesso colore il decoder ha imparato quella cifra; dove non ce ne sono può dare qualunque cosa. Il cerchio tratteggiato è il prior N(0, I) da cui si campiona per generare cifre nuove. Nel pannello «Codifica una cifra» l’ellisse è la gaussiana N(μ, σ²) che l’encoder dà per una cifra, e il punto è z = μ + σ ⊙ ε.',
    en: 'Each dot of the map is a test digit that the encoder turned into two numbers (z₁, z₂), colored by class. The cursor picks a point z and the decoder turns it into a 28 × 28 image. Where there are many dots of the same color the decoder learned that digit; where there are none it can give anything. The dashed circle is the prior N(0, I) we sample from to generate new digits. In the “Encode a digit” panel the ellipse is the Gaussian N(μ, σ²) that the encoder gives for one digit, and the dot is z = μ + σ ⊙ ε.',
  },
} satisfies Record<string, LangText>;
