import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Singular or plural of "step" ("passo"/"passi") for n Euler steps. */
export function stepUnit(n: number, lang: Lang): string {
  if (lang === 'it') return n === 1 ? 'passo' : 'passi';
  return n === 1 ? 'step' : 'steps';
}

export const strings = {
  // ---- Shared ----------------------------------------------------------------------------------------------------
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // ---- Easy: change of variables in 1D ---------------------------------------------------------------------------
  mapGroup: { it: 'Trasformazione f', en: 'Map f' },
  mapAffine: { it: 'Affine', en: 'Affine' },
  mapSshape: { it: 'A S', en: 'S-shaped' },
  mapSpline: { it: 'Lineare a tratti', en: 'Piecewise linear' },
  scaleA: { it: 'Scala a', en: 'Scale a' },
  shiftB: { it: 'Spostamento b', en: 'Shift b' },
  bendC: { it: 'Curvatura c', en: 'Bend c' },
  slope1: { it: 'Pendenza s₁ (z < −1.5)', en: 'Slope s₁ (z < −1.5)' },
  slope2: { it: 'Pendenza s₂ (−1.5 < z < 0)', en: 'Slope s₂ (−1.5 < z < 0)' },
  slope3: { it: 'Pendenza s₃ (0 < z < 1.5)', en: 'Slope s₃ (0 < z < 1.5)' },
  slope4: { it: 'Pendenza s₄ (z > 1.5)', en: 'Slope s₄ (z > 1.5)' },
  pointX: { it: 'Punto scelto x*', en: 'Chosen point x*' },
  densityTitle: { it: 'Densità della variabile trasformata', en: 'Density of the transformed variable' },
  stretchTitle: { it: 'Quanto la mappa stira la retta', en: 'How much the map stretches the line' },
  histX: { it: 'x', en: 'x' },
  histY: { it: 'densità', en: 'density' },
  stretchX: { it: 'x', en: 'x' },
  stretchY: { it: 'f′ in z = f⁻¹(x)', en: 'f′ at z = f⁻¹(x)' },
  histAria: {
    it: 'Istogramma di {n} campioni x = f(z) con z gaussiano standard, e curva della densità ottenuta con la formula del cambio di variabile. Mappa: {map}. Nel punto x* = {x} la densità vale {px}.',
    en: 'Histogram of {n} samples x = f(z) with z standard Gaussian, and the density curve from the change-of-variables formula. Map: {map}. At the point x* = {x} the density is {px}.',
  },
  stretchAria: {
    it: 'Grafico di f′ calcolata in z = f⁻¹(x) al variare di x. Nel punto x* = {x} vale {slope}.',
    en: 'Chart of f′ evaluated at z = f⁻¹(x) as x varies. At the point x* = {x} it is {slope}.',
  },
  mapName: {
    affine: { it: 'affine', en: 'affine' },
    sshape: { it: 'a S', en: 'S-shaped' },
    spline: { it: 'lineare a tratti', en: 'piecewise linear' },
  },
  changeHint: {
    it: 'x* è il punto in cui calcoli la densità; z* = f⁻¹(x*) è il punto della gaussiana di partenza che finisce lì. I due termini si sommano: ln p(x*) = ln p(z*) − ln f′(z*).',
    en: 'x* is the point where you compute the density; z* = f⁻¹(x*) is the point of the starting Gaussian that ends up there. The two terms add up: ln p(x*) = ln p(z*) − ln f′(z*).',
  },

  changeStatus: {
    stretch: {
      label: { it: 'Qui f dilata la retta', en: 'Here f stretches the line' },
      hint: {
        it: 'f′ = {slope} è maggiore di 1: la stessa probabilità si spalma su più spazio e la densità cala a {px}.',
        en: 'f′ = {slope} is larger than 1: the same probability is spread over more room and the density drops to {px}.',
      },
    },
    squeeze: {
      label: { it: 'Qui f comprime la retta', en: 'Here f squeezes the line' },
      hint: {
        it: 'f′ = {slope} è minore di 1: la probabilità si addensa in meno spazio e la densità sale a {px}.',
        en: 'f′ = {slope} is smaller than 1: the probability is packed into less room and the density rises to {px}.',
      },
    },
    neutral: {
      label: { it: 'Qui f non deforma', en: 'Here f does not deform' },
      hint: {
        it: 'f′ = {slope} è circa 1: la densità resta quella di z* ({px}).',
        en: 'f′ = {slope} is about 1: the density stays that of z* ({px}).',
      },
    },
  },

  changeLegend: {
    bars: { it: 'Istogramma dei campioni x = f(z)', en: 'Histogram of the samples x = f(z)' },
    curve: { it: 'Densità dalla formula', en: 'Density from the formula' },
    stretch: { it: 'f′ nel punto z che finisce in x', en: 'f′ at the point z that ends up at x' },
    cursor: { it: 'Punto scelto x*', en: 'Chosen point x*' },
  },
  changeHowToRead: {
    it: 'In alto: le barre sono l’istogramma di tanti campioni x = f(z), con z estratto dalla gaussiana standard; la curva è la densità calcolata con la formula p(x) = p(z) · |dz/dx| con z = f⁻¹(x), senza usare i campioni. Se la formula è giusta, la curva segue le barre. In basso: il fattore di stiramento f′ nel punto z che finisce in x. Dove f′ è grande la densità è bassa, dove è piccola la densità è alta. Il punto x* (linea tratteggiata) è quello dei valori a fianco.',
    en: 'Top: the bars are the histogram of many samples x = f(z), with z drawn from the standard Gaussian; the curve is the density computed with the formula p(x) = p(z) · |dz/dx| with z = f⁻¹(x), without using the samples. If the formula is right, the curve follows the bars. Bottom: the stretching factor f′ at the point z that ends up at x. Where f′ is large the density is low, where it is small the density is high. The point x* (dashed line) is the one in the values beside the charts.',
  },

  // ---- Medium: 2D coupling flow ----------------------------------------------------------------------------------
  layerSlider: { it: 'Strati applicati ℓ', en: 'Layers applied ℓ' },
  layerFormat: { it: '{l} di 3', en: '{l} of 3' },
  scale1: { it: 'Strato 1: scala a₁', en: 'Layer 1: scale a₁' },
  shift1: { it: 'Strato 1: spostamento b₁', en: 'Layer 1: shift b₁' },
  angle2: { it: 'Strato 2: rotazione φ (gradi)', en: 'Layer 2: rotation φ (degrees)' },
  scale3: { it: 'Strato 3: scala a₃', en: 'Layer 3: scale a₃' },
  shift3: { it: 'Strato 3: spostamento b₃', en: 'Layer 3: shift b₃' },
  heatCheck: { it: 'Colora le celle con ln|det|', en: 'Color the cells by ln|det|' },
  warpTitle: { it: 'La griglia di base, strato per strato', en: 'The base grid, layer by layer' },
  warpAria: {
    it: 'Griglia del piano di z deformata dai primi {l} strati del flusso, con {n} campioni gaussiani trasportati. Il punto 1 si trova in {p}. Colore delle celle: ln|det| cumulato, da {lo} (blu) a {hi} (rosso).',
    en: 'Grid of the z plane deformed by the first {l} layers of the flow, with {n} Gaussian samples carried along. Point 1 is at {p}. Cell color: cumulative ln|det|, from {lo} (blue) to {hi} (red).',
  },
  warpAriaNoHeat: {
    it: 'Griglia del piano di z deformata dai primi {l} strati del flusso, con {n} campioni gaussiani trasportati. Il punto 1 si trova in {p}.',
    en: 'Grid of the z plane deformed by the first {l} layers of the flow, with {n} Gaussian samples carried along. Point 1 is at {p}.',
  },
  warpScale: { it: 'ln|det| cumulato', en: 'cumulative ln|det|' },
  couplingHint: {
    it: 'Punto 1 = il primo campione. Il determinante di uno strato di accoppiamento è triangolare: ln|det| = s(x₁), la scala applicata alla coordinata trasformata. La rotazione ha ln|det| = 0. Gli strati non ancora applicati mostrano «—».',
    en: 'Point 1 = the first sample. The determinant of a coupling layer is triangular: ln|det| = s(x₁), the scale applied to the transformed coordinate. The rotation has ln|det| = 0. Layers not yet applied show “—”.',
  },
  couplingStatus: {
    base: {
      label: { it: 'Nessuno strato applicato', en: 'No layer applied yet' },
      hint: {
        it: 'Questa è la gaussiana di partenza: la griglia è quadrata e ogni cella ha ln|det| = 0.',
        en: 'This is the starting Gaussian: the grid is square and every cell has ln|det| = 0.',
      },
    },
    preserving: {
      label: { it: 'Volume conservato', en: 'Volume preserved' },
      hint: {
        it: 'Nel punto 1 il ln|det| cumulato è {sum}: le aree sono invariate, la densità non cambia.',
        en: 'At point 1 the cumulative ln|det| is {sum}: areas are unchanged and the density does not change.',
      },
    },
    expanding: {
      label: { it: 'Il punto 1 viene dilatato', en: 'Point 1 is expanded' },
      hint: {
        it: 'Il ln|det| cumulato è {sum} > 0: le aree intorno al punto crescono e la densità scende a ln p = {lnp}.',
        en: 'The cumulative ln|det| is {sum} > 0: areas around the point grow and the density drops to ln p = {lnp}.',
      },
    },
    contracting: {
      label: { it: 'Il punto 1 viene compresso', en: 'Point 1 is contracted' },
      hint: {
        it: 'Il ln|det| cumulato è {sum} < 0: le aree intorno al punto si riducono e la densità sale a ln p = {lnp}.',
        en: 'The cumulative ln|det| is {sum} < 0: areas around the point shrink and the density rises to ln p = {lnp}.',
      },
    },
  },
  couplingLegend: {
    grid: { it: 'Linee della griglia di z', en: 'Grid lines of z' },
    major: { it: 'Linee z₁ = 0 e z₂ = 0 e ogni 1.5', en: 'Lines z₁ = 0, z₂ = 0 and every 1.5' },
    points: { it: 'Campioni gaussiani trasportati', en: 'Gaussian samples carried along' },
    point1: { it: 'Punto 1', en: 'Point 1' },
    expand: { it: 'Cella dilatata (ln|det| > 0, rosso)', en: 'Expanded cell (ln|det| > 0, red)' },
    contract: { it: 'Cella compressa (ln|det| < 0, blu)', en: 'Contracted cell (ln|det| < 0, blue)' },
  },
  couplingHowToRead: {
    it: 'Il quadrato mostra il piano della variabile di base z. La griglia è deformata dagli strati che hai applicato (cursore ℓ): ogni cella ha seguito lo stesso percorso dei campioni. Una cella rossa è stata dilatata (il suo ln|det| cumulato è positivo), una blu compressa; il bianco è area invariata. Dove le celle si allargano la densità scende, dove si stringono sale. Con il colore spento restano solo le linee. Il punto 1 (cerchio col numero) è quello dei valori a fianco.',
    en: 'The square shows the plane of the base variable z. The grid is deformed by the layers you have applied (slider ℓ): each cell followed the same path as the samples. A red cell has been expanded (its cumulative ln|det| is positive), a blue one contracted; white means area unchanged. Where cells widen the density drops, where they tighten it rises. With the color off only the lines remain. Point 1 (the circle with a number) is the one in the values beside the chart.',
  },

  // ---- Hard: flow matching ---------------------------------------------------------------------------------------
  presetGroup: { it: 'Dati', en: 'Data' },
  presetTwo: { it: 'Due blob', en: 'Two blobs' },
  presetRing: { it: 'Anello', en: 'Ring' },
  presetSmiley: { it: 'Smiley', en: 'Smiley' },
  timeSlider: { it: 'Tempo t', en: 'Time t' },
  eulerSlider: { it: 'Passi di Eulero N', en: 'Euler steps N' },
  fieldCheck: { it: 'Mostra il campo di velocità', en: 'Show the velocity field' },
  conditionalCheck: { it: 'Mostra i percorsi condizionali (rette)', en: 'Show the conditional paths (straight lines)' },
  fieldTitle: { it: 'Il flusso dal rumore ai dati', en: 'The flow from noise to data' },
  fieldAria: {
    it: 'Flow matching con {n} {unit} di Eulero al tempo t = {t}: {share} dei {count} punti entro 3σ da un modo. Il punto 1 si trova in {p}.',
    en: 'Flow matching with {n} Euler {unit} at time t = {t}: {share} of the {count} points within 3σ of a mode. Point 1 is at {p}.',
  },
  previewAria: {
    it: 'Campo di velocità e {count} punti al tempo t = {t}, integrati con {n} {unit} di Eulero: la gaussiana viene trasportata verso l’anello di 8 gaussiane.',
    en: 'Velocity field and {count} points at time t = {t}, integrated with {n} Euler {unit}: the Gaussian is carried toward the ring of 8 Gaussians.',
  },
  previewHint: {
    it: 'Muovi t: le frecce sono il campo v(x, t) e i punti seguono il campo dal rumore (t = 0) ai dati (t = 1).',
    en: 'Move t: the arrows are the field v(x, t) and the points follow it from noise (t = 0) to data (t = 1).',
  },
  matchingHint: {
    it: 'Qui t = 0 è il rumore e t = 1 sono i dati: il verso opposto della lezione sulla diffusione. k = passo di Eulero raggiunto su N. q ≤ 3σ = quota di punti entro 3σ da un modo; a t = 1 è il risultato del campionamento.',
    en: 'Here t = 0 is noise and t = 1 is data: the opposite direction of the diffusion lesson. k = Euler step reached out of N. q ≤ 3σ = share of points within 3σ of a mode; at t = 1 it is the result of the sampling.',
  },
  matchingStatus: {
    good: {
      label: { it: 'Campioni buoni', en: 'Good samples' },
      hint: {
        it: 'A t = 1 il {share} dei punti è entro 3σ da un modo, con {n} {unit} di Eulero.',
        en: 'At t = 1, {share} of the points are within 3σ of a mode, with {n} Euler {unit}.',
      },
    },
    blurry: {
      label: { it: 'Campioni sfocati', en: 'Blurry samples' },
      hint: {
        it: 'A t = 1 solo il {share} dei punti è entro 3σ da un modo ({n} {unit}): molti restano tra due gaussiane.',
        en: 'At t = 1 only {share} of the points are within 3σ of a mode ({n} {unit}): many stay between two Gaussians.',
      },
    },
    poor: {
      label: { it: 'Campioni sbagliati', en: 'Poor samples' },
      hint: {
        it: 'A t = 1 solo il {share} dei punti è entro 3σ da un modo ({n} {unit}): quasi tutti cadono fuori dai dati.',
        en: 'At t = 1 only {share} of the points are within 3σ of a mode ({n} {unit}): almost all fall off the data.',
      },
    },
  },
  matchingLegend: {
    cloud: { it: 'Punti, integrati con N passi di Eulero', en: 'Points, integrated with N Euler steps' },
    ring: { it: 'Zona a 3σ attorno a un modo dei dati', en: '3σ zone around a mode of the data' },
    path: { it: 'Percorso dell’ODE dei punti numerati 1–4', en: 'ODE path of the numbered points 1–4' },
    arrow: { it: 'Campo v(x, t) (direzione vera, lunghezza compressa)', en: 'Field v(x, t) (true direction, compressed length)' },
    conditional: { it: 'Percorso condizionale: retta da x₀ a un x₁ a caso', en: 'Conditional path: straight line from x₀ to a random x₁' },
    marker: { it: 'Posizione su quella retta al tempo t', en: 'Position on that line at time t' },
  },
  matchingHowToRead: {
    it: 'Ogni punto parte da una gaussiana standard al tempo t = 0 e segue il campo di velocità v(x, t), le frecce grigie, con N passi di Eulero fino a t = 1, dove dovrebbe trovarsi sui dati (i cerchi tratteggiati verdi, zone a 3σ). Con N piccolo i passi sono lunghi e il punto salta: con N = 1 tutti finiscono nella media dei dati. Le linee numerate in colore pieno sono i percorsi dell’ODE dei punti 1–4. Con la casella dei percorsi condizionali compaiono anche le rette tratteggiate xₜ = (1 − t) x₀ + t x₁ verso un x₁ estratto a caso dai dati (non è dove l’ODE porta il punto), e un quadrato vuoto che mostra la posizione su quella retta al tempo t. Il campo però è la media di tutte le rette che passano per x: è per questo che i percorsi dell’ODE si curvano.',
    en: 'Each point starts from a standard Gaussian at time t = 0 and follows the velocity field v(x, t), the gray arrows, with N Euler steps up to t = 1, where it should sit on the data (the dashed green circles, 3σ zones). With small N the steps are long and the point jumps: with N = 1 everything lands on the mean of the data. The numbered solid-color lines are the ODE paths of points 1–4. With the conditional-paths box on you also see the dashed straight lines xₜ = (1 − t) x₀ + t x₁ toward an x₁ drawn at random from the data (not where the ODE takes the point), and an empty square showing the position on that line at time t. The field, however, is the average of all the lines through x: that is why the ODE paths bend.',
  },
} as const satisfies Record<string, unknown>;

export const presetLabel = {
  two: strings.presetTwo,
  ring: strings.presetRing,
  smiley: strings.presetSmiley,
} as const;
