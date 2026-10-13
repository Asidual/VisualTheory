import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ChainParams } from './model';

/** What a guided prompt must produce; checked by scenarios.test.ts with model.ts. */
export interface ChainExpect {
  /** Exact derivative dy/dt at the prompt's point. */
  derivative: number;
  /** Slope of the secant, when the prompt is about it. */
  secant?: number;
  /** Whether the slope counts as "flat" (|slope| < FLAT_SLOPE). */
  flat: boolean;
}

export interface ChainPrompt extends GuidedPromptData<ChainParams> {
  expect: ChainExpect;
}

export type ControlId = 'a' | 'b';

export interface ChainScenario extends ScenarioData<ChainParams, ChainPrompt> {
  /** Name of the variable we differentiate with respect to. */
  variable: 'x' | 'w';
  /** Visible range of the horizontal axis (and range of the first slider). */
  domain: [number, number];
  /** TeX shown above the charts. */
  tex: string;
  /** Plain-text name of the function, for aria-labels. */
  plain: string;
  /** Extra sliders besides the point and the secant width. */
  controls: ControlId[];
}

export const H_RANGE = { min: 0.001, max: 4 } as const;
export const A_RANGE = { min: -3, max: 3, step: 0.5 } as const;
export const B_RANGE = { min: -3, max: 3, step: 0.5 } as const;
export const T_STEP = 0.05;

export const scenarios: ChainScenario[] = [
  {
    id: 'easy',
    title: { it: 'La parabola', en: 'The parabola' },
    description: {
      it: 'y = (a·x)², cioè u = a·x seguito da y = u². Con a = 1 è la parabola x²: la tangente scorre sulla curva e la secante, restringendosi, la raggiunge. Cambia a per vedere due ingranaggi che si moltiplicano.',
      en: 'y = (a·x)², that is u = a·x followed by y = u². With a = 1 it is the parabola x²: the tangent slides along the curve and the secant, as it narrows, reaches it. Change a to see two gears multiply.',
    },
    params: { fn: 'square', t: 1, h: 1, a: 1, b: 0 },
    variable: 'x',
    domain: [-2, 2],
    tex: String.raw`y=(a\,x)^2,\qquad u=a\,x,\qquad y=u^2`,
    plain: 'y = (a·x)²',
    controls: ['a'],
    prompts: [
      {
        text: {
          it: 'Riduci la larghezza della secante h a 0.01.',
          en: 'Shrink the secant width h to 0.01.',
        },
        apply: { h: 0.01 },
        explanation: {
          it: 'Con h = 1 la pendenza della secante è 3, con h = 0.01 è 2.01: la differenza è esattamente h. Al tendere di h a 0 la secante diventa la tangente, di pendenza 2x = 2. È la definizione di derivata.',
          en: 'With h = 1 the secant slope is 3, with h = 0.01 it is 2.01: the difference is exactly h. As h tends to 0 the secant becomes the tangent, with slope 2x = 2. That is the definition of the derivative.',
        },
        expect: { derivative: 2, secant: 2.01, flat: false },
      },
      {
        text: {
          it: 'Sposta il punto a x = 0.',
          en: 'Move the point to x = 0.',
        },
        apply: { t: 0 },
        explanation: {
          it: 'In x = 0 la tangente è orizzontale: la derivata 2x vale 0. È il fondo della parabola, il punto in cui la discesa del gradiente si fermerebbe. Il badge segnala che la curva è piatta lì.',
          en: 'At x = 0 the tangent is horizontal: the derivative 2x equals 0. This is the bottom of the parabola, where gradient descent would stop. The badge flags that the curve is flat there.',
        },
        expect: { derivative: 0, flat: true },
      },
      {
        text: {
          it: 'Imposta a = 3 e riduci h a 0.01: y = (3x)².',
          en: 'Set a = 3 and shrink h to 0.01: y = (3x)².',
        },
        apply: { a: 3, h: 0.01 },
        explanation: {
          it: 'In x = 1 si ha u = 3. L’ingranaggio interno moltiplica per g′ = 3, quello esterno per f′(u) = 2u = 6: la derivata è 3 · 6 = 18. Controllo: y = 9x² ha derivata 18x = 18.',
          en: 'At x = 1 we have u = 3. The inner gear multiplies by g′ = 3, the outer one by f′(u) = 2u = 6: the derivative is 3 · 6 = 18. Check: y = 9x² has derivative 18x = 18.',
        },
        expect: { derivative: 18, flat: false },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'La sigmoide e la saturazione', en: 'The sigmoid and saturation' },
    description: {
      it: 'y = σ(x). La pendenza è massima (0.25) al centro e scende verso 0 sulle code: dove la curva è quasi piatta, un cambiamento di x quasi non arriva a y. Si chiama saturazione.',
      en: 'y = σ(x). The slope is highest (0.25) at the center and falls toward 0 on the tails: where the curve is almost flat, a change in x barely reaches y. This is called saturation.',
    },
    params: { fn: 'sigmoid', t: 0, h: 1, a: 1, b: 0 },
    variable: 'x',
    domain: [-6, 6],
    tex: String.raw`y=\sigma(x),\qquad u=x,\qquad \sigma(u)=\frac{1}{1+e^{-u}}`,
    plain: 'y = σ(x)',
    controls: [],
    prompts: [
      {
        text: { it: 'Sposta il punto a x = 2.', en: 'Move the point to x = 2.' },
        apply: { t: 2 },
        explanation: {
          it: 'σ′(2) = σ(2)(1 − σ(2)) = 0.881 · 0.119 ≈ 0.105: già meno della metà del valore al centro (0.25). L’ingranaggio esterno riduce lo spostamento a circa un decimo.',
          en: 'σ′(2) = σ(2)(1 − σ(2)) = 0.881 · 0.119 ≈ 0.105: already less than half the value at the center (0.25). The outer gear shrinks the nudge to about a tenth.',
        },
        expect: { derivative: 0.105, flat: false },
      },
      {
        text: {
          it: 'Porta il punto a x = 6 e h a 0.01.',
          en: 'Move the point to x = 6 and set h to 0.01.',
        },
        apply: { t: 6, h: 0.01 },
        explanation: {
          it: 'σ′(6) ≈ 0.0025: la curva è quasi piatta e il segnale che attraversa l’ingranaggio esterno si riduce di 400 volte. Il badge segnala la saturazione: è l’origine del problema dei gradienti che svaniscono.',
          en: 'σ′(6) ≈ 0.0025: the curve is almost flat and the signal passing through the outer gear is cut by a factor of 400. The badge flags saturation: this is the origin of the vanishing gradient problem.',
        },
        expect: { derivative: 0.0025, flat: true },
      },
      {
        text: {
          it: 'Parti da x = 0 e allarga la secante: h = 4.',
          en: 'Start from x = 0 and widen the secant: h = 4.',
        },
        apply: { t: 0, h: 4 },
        explanation: {
          it: 'La secante tra x = 0 e x = 4 ha pendenza (0.982 − 0.5)/4 ≈ 0.12, meno della metà della derivata (0.25): su un intervallo largo la curva si piega e la secante non descrive più la pendenza locale. Serve h piccolo.',
          en: 'The secant between x = 0 and x = 4 has slope (0.982 − 0.5)/4 ≈ 0.12, less than half the derivative (0.25): over a wide interval the curve bends and the secant no longer describes the local slope. A small h is needed.',
        },
        expect: { derivative: 0.25, secant: 0.1205, flat: false },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Derivare σ(wx + b) rispetto a w', en: 'Differentiating σ(wx + b) with respect to w' },
    description: {
      it: 'y = σ(w·x + b) con l’input x e il bias b fissati: la variabile è il peso w. Gli ingranaggi sono u = w·x + b (con du/dw = x) e y = σ(u): la derivata è σ′(u) · x.',
      en: 'y = σ(w·x + b) with the input x and bias b fixed: the variable is the weight w. The gears are u = w·x + b (with du/dw = x) and y = σ(u): the derivative is σ′(u) · x.',
    },
    params: { fn: 'sigmoid', t: 0.5, h: 0.5, a: 2, b: -1 },
    variable: 'w',
    domain: [-4, 4],
    tex: String.raw`y=\sigma(w\,x+b),\qquad u=w\,x+b,\qquad \frac{dy}{dw}=\sigma'(u)\cdot x`,
    plain: 'y = σ(w·x + b)',
    controls: ['a', 'b'],
    prompts: [
      {
        text: { it: 'Imposta il peso w = 1 (con x = 2 e b = −1).', en: 'Set the weight w = 1 (with x = 2 and b = −1).' },
        apply: { t: 1 },
        explanation: {
          it: 'u = 2 · 1 − 1 = 1. L’ingranaggio interno moltiplica per x = 2; quello esterno per σ′(1) = 0.731 · 0.269 ≈ 0.197. Totale: dy/dw = 2 · 0.197 ≈ 0.393.',
          en: 'u = 2 · 1 − 1 = 1. The inner gear multiplies by x = 2; the outer one by σ′(1) = 0.731 · 0.269 ≈ 0.197. Total: dy/dw = 2 · 0.197 ≈ 0.393.',
        },
        expect: { derivative: 0.3932, flat: false },
      },
      {
        text: {
          it: 'Porta l’input a x = 3 e il peso a w = 2.',
          en: 'Set the input to x = 3 and the weight to w = 2.',
        },
        apply: { a: 3, t: 2 },
        explanation: {
          it: 'u = 3 · 2 − 1 = 5: il neurone è saturo. σ′(5) ≈ 0.0066 e dy/dw = 3 · 0.0066 ≈ 0.02. Anche con un input grande, cambiare w quasi non cambia l’uscita, quindi un passo di gradiente quasi non lo sposta.',
          en: 'u = 3 · 2 − 1 = 5: the neuron is saturated. σ′(5) ≈ 0.0066 and dy/dw = 3 · 0.0066 ≈ 0.02. Even with a large input, changing w barely changes the output, so a gradient step hardly moves it.',
        },
        expect: { derivative: 0.0199, flat: true },
      },
      {
        text: { it: 'Metti l’input a x = 0.', en: 'Set the input to x = 0.' },
        apply: { a: 0 },
        explanation: {
          it: 'L’ingranaggio interno ha g′ = x = 0: du = 0 qualunque sia lo spostamento di w. La derivata è 0 anche se σ′(u) non è piccola: se l’input è 0, il peso non influenza l’uscita.',
          en: 'The inner gear has g′ = x = 0: du = 0 whatever the nudge on w. The derivative is 0 even though σ′(u) is not small: if the input is 0, the weight has no influence on the output.',
        },
        expect: { derivative: 0, flat: true },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): ChainScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
