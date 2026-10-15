import type { PresetId } from '../diffusion/model';
import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { defaultMap, type MapId, type MapParams } from './change';
import type { CouplingParams } from './coupling';

export type View = 'change' | 'coupling' | 'matching';

export interface FlowsParams {
  view: View;
  // ---- Change of variables in 1D (easy)
  map: MapId;
  /** Affine map x = a z + b. */
  a: number;
  b: number;
  /** S-shaped map x = z + c tanh(z). */
  bend: number;
  /** Piecewise-linear map: slopes on the four pieces. */
  s1: number;
  s2: number;
  s3: number;
  s4: number;
  /** The point x* where the density is read. */
  point: number;
  // ---- Coupling flow in 2D (medium)
  /** Number of layers applied, 0..3. */
  layer: number;
  a1: number;
  b1: number;
  /** Rotation of layer 2, in degrees. */
  phi: number;
  a3: number;
  b3: number;
  heat: boolean;
  // ---- Flow matching (hard)
  preset: PresetId;
  /** Time in [0, 1]; t = 0 is noise, t = 1 is data. */
  t: number;
  /** Index into EULER_CHOICES. */
  stepsIndex: number;
  field: boolean;
  conditional: boolean;
}

export interface FlowsPrompt extends GuidedPromptData<FlowsParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    /** Easy: density p(x*) and its two terms at the chosen point. */
    px?: [min: number, max: number];
    logPz?: [min: number, max: number];
    logJac?: [min: number, max: number];
    /** Medium: ln|det| of the given layers (1-based) for point 1, range each. */
    logDet1?: [min: number, max: number];
    /** Medium: cumulative ln|det| of point 1 over the applied layers, range. */
    totalLogDet?: [min: number, max: number];
    /** Medium: every cell of the heat map has |ln det| below this value. */
    heatFlat?: number;
    /** Medium: the heat map is positive on the right half of the base grid and negative on the left half (layer 1 scale a₁ > 0 only). */
    heatSplit?: boolean;
    /** Medium: ln p of point 1 minus ln p(z) of the base point is within this tolerance of zero. */
    samePointDensity?: number;
    /** Hard: share of final samples within 3σ of a mode, and mean radius of the final cloud. */
    share?: [min: number, max: number];
    meanRadius?: [min: number, max: number];
    steps?: number;
    /** Hard: v(x, t) at the shown time equals -x (t = 0) or +x (t = 1) at the probe points. */
    fieldIs?: 'minus-x' | 'plus-x';
  };
}

/** The map that the easy scenario's controls describe. */
export function toMapParams(p: FlowsParams): MapParams {
  return { ...defaultMap, map: p.map, a: p.a, b: p.b, bend: p.bend, slopes: [p.s1, p.s2, p.s3, p.s4] };
}

/** The coupling flow that the medium scenario's controls describe. */
export function toCouplingParams(p: FlowsParams): CouplingParams {
  return { a1: p.a1, b1: p.b1, phi: p.phi, a3: p.a3, b3: p.b3 };
}

export type FlowsScenario = ScenarioData<FlowsParams, FlowsPrompt>;

export const base: FlowsParams = {
  view: 'change',
  map: 'affine',
  a: 0.8,
  b: 1,
  bend: 2,
  s1: 1,
  s2: 1,
  s3: 1,
  s4: 1,
  point: 1,
  layer: 3,
  a1: 0.5,
  b1: 1.2,
  phi: 45,
  a3: 0.5,
  b3: -0.8,
  heat: true,
  preset: 'ring',
  t: 0.5,
  stepsIndex: 2,
  field: true,
  conditional: false,
};

/** Slider ranges, shared by the lab and the tests. */
export const RANGES = {
  a: { min: 0.3, max: 3, step: 0.05 },
  b: { min: -3, max: 3, step: 0.1 },
  bend: { min: -0.7, max: 3, step: 0.1 },
  slope: { min: 0.3, max: 3, step: 0.1 },
  point: { min: -4, max: 4, step: 0.1 },
  scale: { min: -1, max: 1, step: 0.1 },
  shift: { min: -2, max: 2, step: 0.1 },
  phi: { min: 0, max: 180, step: 5 },
  t: { min: 0, max: 1, step: 0.01 },
} as const;

export const scenarios: FlowsScenario[] = [
  {
    id: 'easy',
    title: { it: 'Il cambio di variabile in 1D', en: 'Change of variables in 1D' },
    description: {
      it: 'Una gaussiana standard z viene spinta attraverso una mappa invertibile x = f(z). Le barre sono i campioni trasformati; la curva è la densità ottenuta con la formula del cambio di variabile, senza campioni. Cambia la mappa e il punto x*: i valori a fianco mostrano i due termini della formula.',
      en: 'A standard Gaussian z is pushed through an invertible map x = f(z). The bars are the transformed samples; the curve is the density from the change-of-variables formula, with no samples. Change the map and the point x*: the values beside the charts show the two terms of the formula.',
    },
    params: { ...base, view: 'change', map: 'affine', a: 0.8, b: 1, point: 1 },
    prompts: [
      {
        text: { it: 'Scegli la mappa affine con a = 2, b = 0 e il punto x* = 0.', en: 'Pick the affine map with a = 2, b = 0 and the point x* = 0.' },
        apply: { map: 'affine', a: 2, b: 0, point: 0 },
        explanation: {
          it: 'Raddoppiare la scala spalma la stessa probabilità su una retta lunga il doppio: la densità in 0 scende da 0.399 a 0.199. I due termini sono ln p(z*) = −0.919 e −ln 2 = −0.693; la somma è ln p(x*) = −1.612.',
          en: 'Doubling the scale spreads the same probability over a line twice as long: the density at 0 drops from 0.399 to 0.199. The two terms are ln p(z*) = −0.919 and −ln 2 = −0.693; their sum is ln p(x*) = −1.612.',
        },
        expect: { px: [0.199, 0.2], logPz: [-0.92, -0.918], logJac: [-0.694, -0.692] },
      },
      {
        text: { it: 'Passa alla mappa a S con c = 2 e porta x* a 0.', en: 'Switch to the S-shaped map with c = 2 and move x* to 0.' },
        apply: { map: 'sshape', bend: 2, point: 0 },
        explanation: {
          it: 'In 0 la mappa a S ha pendenza f′(0) = 1 + c = 3: stira il centro di un fattore 3 e la densità cala a 0.133 (ln p(x*) = −2.018). Nelle code la pendenza torna vicina a 1, e la curva ricalca le barre anche dove la mappa non è lineare.',
          en: 'At 0 the S-shaped map has slope f′(0) = 1 + c = 3: it stretches the center by a factor 3 and the density drops to 0.133 (ln p(x*) = −2.018). In the tails the slope returns close to 1, and the curve follows the bars even where the map is not linear.',
        },
        expect: { px: [0.132, 0.134], logJac: [-1.1, -1.097] },
      },
      {
        text: {
          it: 'Passa alla mappa lineare a tratti, imposta s₂ = 2 e s₃ = 0.4 (s₁ = s₄ = 1) e porta x* a 0.2.',
          en: 'Switch to the piecewise-linear map, set s₂ = 2 and s₃ = 0.4 (s₁ = s₄ = 1) and move x* to 0.2.',
        },
        apply: { map: 'spline', s1: 1, s2: 2, s3: 0.4, s4: 1, point: 0.2 },
        explanation: {
          it: 'A destra di 0 la pendenza è 0.4: z* = 0.2 / 0.4 = 0.5 e la densità sale a 0.880, più del picco 0.399 della gaussiana di partenza. Una densità può superare il picco di partenza, e anche 1, senza problemi: la probabilità è l’area sotto la curva. A sinistra di 0 la pendenza è 2 e la densità vale circa 0.2: la curva ha un salto in 0.',
          en: 'To the right of 0 the slope is 0.4: z* = 0.2 / 0.4 = 0.5 and the density rises to 0.880, more than the 0.399 peak of the starting Gaussian. A density can exceed the starting peak, and even 1, with no problem: probability is the area under the curve. To the left of 0 the slope is 2 and the density is about 0.2: the curve has a jump at 0.',
        },
        expect: { px: [0.879, 0.881], logJac: [0.915, 0.917] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Un flusso a strati in 2D', en: 'A layered flow in 2D' },
    description: {
      it: 'Tre strati invertibili: un accoppiamento affine, una rotazione, un altro accoppiamento. La griglia del piano di z viene deformata strato per strato e i campioni gaussiani la seguono. Il colore delle celle è il ln|det| cumulato: rosso dove l’area cresce, blu dove si riduce. Il determinante di ogni strato di accoppiamento è triangolare, perciò vale exp(s) e il suo logaritmo è semplicemente s.',
      en: 'Three invertible layers: an affine coupling, a rotation, another coupling. The grid of the z plane is deformed layer by layer and the Gaussian samples follow it. The cell color is the cumulative ln|det|: red where area grows, blue where it shrinks. The determinant of each coupling layer is triangular, so it equals exp(s) and its logarithm is simply s.',
    },
    params: { ...base, view: 'coupling', layer: 3, a1: 0.5, b1: 1.2, phi: 45, a3: 0.5, b3: -0.8, heat: true },
    prompts: [
      {
        text: { it: 'Porta ℓ a 1 e leggi ln|det J₁| del punto 1.', en: 'Move ℓ to 1 and read ln|det J₁| of point 1.' },
        apply: { layer: 1 },
        explanation: {
          it: 'Il punto 1 parte da z = (1.403, 0.722). Il primo strato non tocca z₁ e ha ln|det J₁| = s(z₁) = 0.5 · tanh(1.403) = 0.443. I valori degli strati 2 e 3 mostrano «—» perché non sono ancora stati applicati.',
          en: 'Point 1 starts at z = (1.403, 0.722). The first layer does not touch z₁ and has ln|det J₁| = s(z₁) = 0.5 · tanh(1.403) = 0.443. The values of layers 2 and 3 show “—” because they have not been applied yet.',
        },
        expect: { logDet1: [0.442, 0.444] },
      },
      {
        text: { it: 'Azzera le scale: a₁ = 0 e a₃ = 0 (restano solo gli spostamenti e la rotazione).', en: 'Set the scales to zero: a₁ = 0 and a₃ = 0 (only the shifts and the rotation remain).' },
        apply: { a1: 0, a3: 0 },
        explanation: {
          it: 'La griglia si piega ancora, perché gli spostamenti b sin(z₁) muovono i punti, ma tutte le celle diventano bianche: ln|det| = 0 ovunque, quindi le aree non cambiano. Per il punto 1 ln p(x) = ln p(z) = −3.082: uno spostamento sposta la densità, non la dilata.',
          en: 'The grid still bends, because the shifts b sin(z₁) move the points, but every cell turns white: ln|det| = 0 everywhere, so areas do not change. For point 1 ln p(x) = ln p(z) = −3.082: a shift moves the density around, it does not dilate it.',
        },
        expect: { heatFlat: 1e-9, totalLogDet: [-1e-9, 1e-9], samePointDensity: 1e-9 },
      },
      {
        text: {
          it: 'Imposta a₁ = 1, tutto il resto a zero (b₁ = b₃ = 0, a₃ = 0, φ = 0) e porta ℓ a 1.',
          en: 'Set a₁ = 1 and everything else to zero (b₁ = b₃ = 0, a₃ = 0, φ = 0) and move ℓ to 1.',
        },
        apply: { a1: 1, b1: 0, phi: 0, a3: 0, b3: 0, layer: 1 },
        explanation: {
          it: 'La scala s(z₁) = tanh(z₁) è positiva per z₁ > 0 e negativa per z₁ < 0: la metà destra della griglia si dilata (rosso) lungo la verticale e la sinistra si comprime (blu). Per il punto 1 ln|det J₁| = tanh(1.403) = 0.886.',
          en: 'The scale s(z₁) = tanh(z₁) is positive for z₁ > 0 and negative for z₁ < 0: the right half of the grid stretches (red) along the vertical and the left half compresses (blue). For point 1 ln|det J₁| = tanh(1.403) = 0.886.',
        },
        expect: { logDet1: [0.885, 0.887], heatSplit: true },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Flow matching: il campo che trasporta', en: 'Flow matching: the field that transports' },
    description: {
      it: 'Il campo di velocità v(x, t) = E[x₁ − x₀ | xₜ = x] trasporta una gaussiana standard (t = 0) su otto gaussiane disposte ad anello (t = 1), con la formula esatta al posto di una rete. Si integra l’ODE con N passi di Eulero. Qui t = 0 è il rumore: è il verso opposto della lezione sulla diffusione. Parti da N = 4 e cambia N, il tempo e i percorsi.',
      en: 'The velocity field v(x, t) = E[x₁ − x₀ | xₜ = x] carries a standard Gaussian (t = 0) onto eight Gaussians arranged in a ring (t = 1), with the exact formula in place of a network. The ODE is integrated with N Euler steps. Here t = 0 is noise: the opposite direction of the diffusion lesson. Start from N = 4 and change N, the time and the paths.',
    },
    params: { ...base, view: 'matching', preset: 'ring', t: 0.5, stepsIndex: 2, field: true, conditional: false },
    prompts: [
      {
        text: { it: 'Porta N a 1 e t a 1.', en: 'Set N to 1 and t to 1.' },
        apply: { stepsIndex: 0, t: 1 },
        explanation: {
          it: 'Con un solo passo, da t = 0 a 1, si usa v(x, 0) = −x (la media dei dati è l’origine): x + v(x, 0) = 0 per ogni punto. Tutti i 300 punti collassano nell’origine, dove non ci sono dati: nessun punto è entro 3σ da un modo.',
          en: 'With a single step, from t = 0 to 1, one uses v(x, 0) = −x (the mean of the data is the origin): x + v(x, 0) = 0 for every point. All 300 points collapse onto the origin, where there is no data: no point is within 3σ of a mode.',
        },
        expect: { steps: 1, share: [0, 0.001], meanRadius: [0, 0.001] },
      },
      {
        text: { it: 'Porta N a 32 e t a 1.', en: 'Set N to 32 and t to 1.' },
        apply: { stepsIndex: 4, t: 1 },
        explanation: {
          it: 'Con 32 passi circa il 99% dei punti arriva entro 3σ da un modo. Con N = 4 era circa il 65%, con N = 8 circa il 93%. Con 100 passi non va meglio in modo percepibile: oltre qualche decina di passi si paga e basta.',
          en: 'With 32 steps about 99% of the points reach a place within 3σ of a mode. With N = 4 it was about 65%, with N = 8 about 93%. With 100 steps it is not noticeably better: beyond a few dozen steps you only pay.',
        },
        expect: { steps: 32, share: [0.97, 1] },
      },
      {
        text: { it: 'Porta t a 0 con il campo acceso.', en: 'Set t to 0 with the field on.' },
        apply: { t: 0, field: true },
        explanation: {
          it: 'A t = 0 il campo è v(x, 0) = −x quando la media dei dati è l’origine, come nell’anello: tutte le frecce puntano verso il centro e la loro lunghezza vera è la distanza dal centro (quella disegnata è compressa). Un punto che segue questa freccia per un tempo 1 arriva esattamente nell’origine.',
          en: 'At t = 0 the field is v(x, 0) = −x when the mean of the data is the origin, as for the ring: all the arrows point toward the center and their true length is the distance from the center (the drawn length is compressed). A point that follows this arrow for a time 1 lands exactly on the origin.',
        },
        expect: { fieldIs: 'minus-x' },
      },
      {
        text: { it: 'Porta t a 1 con il campo acceso e i percorsi condizionali attivi.', en: 'Set t to 1 with the field on and the conditional paths enabled.' },
        apply: { t: 1, field: true, conditional: true },
        explanation: {
          it: 'A t = 1 il campo è v(x, 1) = x per ogni x: le frecce puntano verso l’esterno. Le rette tratteggiate sono i percorsi condizionali xₜ = (1 − t) x₀ + t x₁, dritti per costruzione; le linee numerate sono i percorsi dell’ODE. Partono dallo stesso x₀ ma non coincidono: il campo è la media su tutti gli x₁ compatibili, e per questo i percorsi dell’ODE si piegano.',
          en: 'At t = 1 the field is v(x, 1) = x for every x: the arrows point outward. The dashed lines are the conditional paths xₜ = (1 − t) x₀ + t x₁, straight by construction; the numbered lines are the ODE paths. They start from the same x₀ but do not coincide: the field is the average over all compatible x₁, which is why the ODE paths bend.',
        },
        expect: { fieldIs: 'plus-x' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): FlowsScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
