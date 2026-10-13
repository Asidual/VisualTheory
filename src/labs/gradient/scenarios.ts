import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ObjectiveId, Vec2 } from './model';

export interface GradientParams {
  objective: ObjectiveId;
  /** The point (x, y) where the gradient is computed. */
  x: number;
  y: number;
  /** Direction of the unit vector u of the directional derivative, in degrees from the x axis. */
  phi: number;
}

/** What a prompt must produce; checked by scenarios.test.ts against the model. All values at the merged parameters. */
export interface GradientExpect {
  /** ∇f at the point. */
  gradient?: Vec2;
  /** ‖∇f‖. */
  norm?: number;
  /** D_u f for the direction ω. */
  directional?: number;
  /** Angle in degrees between −∇f and the direction to the minimum. */
  angleToMin?: number;
  /** The angle between −∇f and the direction to the minimum is larger than 90°. */
  descentAwayFromMin?: boolean;
  /** f takes values above and below f(point) in the two given nearby points (saddle: 0 < f(a), f(b) < 0). */
  saddleCheck?: { up: Vec2; down: Vec2 };
}

export interface GradientPrompt extends GuidedPromptData<GradientParams> {
  expect: GradientExpect;
}

export type GradientScenario = ScenarioData<GradientParams, GradientPrompt>;

export const PHI_RANGE = { min: 0, max: 360 } as const;

export const scenarios: GradientScenario[] = [
  {
    id: 'easy',
    title: { it: 'La ciotola ovale', en: 'The oval bowl' },
    description: {
      it: 'f(x, y) = x² + 3y²: curve di livello ellittiche, più ripide lungo y che lungo x. Il gradiente è (2x, 6y).',
      en: 'f(x, y) = x² + 3y²: elliptical level curves, steeper along y than along x. The gradient is (2x, 6y).',
    },
    params: { objective: 'ellipse', x: 1.5, y: 0.5, phi: 180 },
    prompts: [
      {
        text: {
          it: 'Ruota la direzione u a ω = 45°, la direzione del gradiente.',
          en: 'Turn the direction u to ω = 45°, the direction of the gradient.',
        },
        apply: { phi: 45 },
        explanation: {
          it: 'In (1.5, 0.5) il gradiente vale (3, 3), di lunghezza 3√2 ≈ 4.24 e angolo 45°. Con u parallelo al gradiente la derivata direzionale è ∇f·u = 3 cos 45° + 3 sin 45° = ‖∇f‖ ≈ 4.24: è il valore massimo che si può ottenere cambiando direzione.',
          en: 'At (1.5, 0.5) the gradient is (3, 3), of length 3√2 ≈ 4.24 and angle 45°. With u parallel to the gradient the directional derivative is ∇f·u = 3 cos 45° + 3 sin 45° = ‖∇f‖ ≈ 4.24: the largest value you can get by changing direction.',
        },
        expect: { gradient: [3, 3], norm: Math.sqrt(18), directional: Math.sqrt(18) },
      },
      {
        text: {
          it: 'Ora ruota u a ω = 135°, perpendicolare al gradiente.',
          en: 'Now turn u to ω = 135°, perpendicular to the gradient.',
        },
        apply: { phi: 135 },
        explanation: {
          it: 'La derivata direzionale vale 3 cos 135° + 3 sin 135° = 0: spostandoti in quella direzione f non cambia (al primo ordine). È la direzione della tangente alla curva di livello, e la freccia di u si sovrappone al segmento tratteggiato.',
          en: 'The directional derivative is 3 cos 135° + 3 sin 135° = 0: moving that way, f does not change (to first order). It is the direction of the tangent to the level curve, and the arrow of u lies on top of the dashed segment.',
        },
        expect: { directional: 0 },
      },
      {
        text: {
          it: 'Prova ω = 225°, opposta al gradiente.',
          en: 'Try ω = 225°, opposite to the gradient.',
        },
        apply: { phi: 225 },
        explanation: {
          it: 'La derivata direzionale vale −3√2 ≈ −4.24: f scende alla massima velocità possibile. È la direzione che la discesa del gradiente userà nella lezione successiva.',
          en: 'The directional derivative is −3√2 ≈ −4.24: f decreases at the fastest possible rate. It is the direction gradient descent will use in the next lesson.',
        },
        expect: { directional: -Math.sqrt(18) },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'La sella', en: 'The saddle' },
    description: {
      it: 'f(x, y) = x² − y²: sale lungo x e scende lungo y. Il gradiente (2x, −2y) si annulla nell’origine, che però non è un minimo.',
      en: 'f(x, y) = x² − y²: it rises along x and falls along y. The gradient (2x, −2y) vanishes at the origin, which is nonetheless not a minimum.',
    },
    params: { objective: 'saddle', x: 1, y: 1, phi: 180 },
    prompts: [
      {
        text: {
          it: 'Porta il punto nell’origine (0, 0).',
          en: 'Move the point to the origin (0, 0).',
        },
        apply: { x: 0, y: 0 },
        explanation: {
          it: 'Il gradiente è (0, 0) e la derivata direzionale è 0 in ogni direzione: la freccia scompare. Ma non è un minimo: spostando solo x di 0.5 si ha f = 0.25 > 0, spostando solo y di 0.5 si ha f = −0.25 < 0. Gradiente nullo non vuol dire minimo.',
          en: 'The gradient is (0, 0) and the directional derivative is 0 in every direction: the arrow disappears. It is not a minimum, though: moving only x by 0.5 gives f = 0.25 > 0, moving only y by 0.5 gives f = −0.25 < 0. A zero gradient does not mean a minimum.',
        },
        expect: { gradient: [0, 0], norm: 0, directional: 0, saddleCheck: { up: [0.5, 0], down: [0, 0.5] } },
      },
      {
        text: {
          it: 'Dal punto (1, 1) ruota u a ω = 45°.',
          en: 'From the point (1, 1) turn u to ω = 45°.',
        },
        apply: { phi: 45 },
        explanation: {
          it: 'In (1, 1) il gradiente è (2, −2), perpendicolare alla retta y = x. Lungo quella retta f = x² − x² = 0 sempre: è la curva di livello f = 0, e la derivata direzionale 2 cos 45° − 2 sin 45° = 0 lo conferma.',
          en: 'At (1, 1) the gradient is (2, −2), perpendicular to the line y = x. Along that line f = x² − x² = 0 always: it is the level curve f = 0, and the directional derivative 2 cos 45° − 2 sin 45° = 0 confirms it.',
        },
        expect: { gradient: [2, -2], norm: Math.sqrt(8), directional: 0 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'La valle stretta e curva', en: 'The narrow curved valley' },
    description: {
      it: 'f(x, y) = (1 − x)² + 10(y − x²)²: una valle stretta lungo la parabola y = x², con il minimo in (1, 1). Qui il gradiente non punta verso il minimo.',
      en: 'f(x, y) = (1 − x)² + 10(y − x²)²: a narrow valley along the parabola y = x², with the minimum at (1, 1). Here the gradient does not point toward the minimum.',
    },
    params: { objective: 'valley', x: 0, y: 1, phi: 0 },
    prompts: [
      {
        text: {
          it: 'Guarda il punto (0, 1), sulla parete della valle.',
          en: 'Look at the point (0, 1), on the wall of the valley.',
        },
        apply: { x: 0, y: 1 },
        explanation: {
          it: 'Il gradiente è (−2, 20), lungo circa 20.1: quasi verticale. Il minimo è a destra, in (1, 1), ma −∇f = (2, −20) punta verso il basso: forma un angolo di circa 84° con la direzione del minimo. Il gradiente vede la pendenza locale, non dove sta il fondo.',
          en: 'The gradient is (−2, 20), about 20.1 long: almost vertical. The minimum is to the right, at (1, 1), but −∇f = (2, −20) points downward: it makes an angle of about 84° with the direction of the minimum. The gradient sees the local slope, not where the bottom is.',
        },
        expect: { gradient: [-2, 20], norm: Math.sqrt(404), angleToMin: 84.289 },
      },
      {
        text: {
          it: 'Sposta il punto sul fondo della valle, in (0.5, 0.25).',
          en: 'Move the point onto the floor of the valley, at (0.5, 0.25).',
        },
        apply: { x: 0.5, y: 0.25 },
        explanation: {
          it: 'Sul fondo y = x² la componente y del gradiente è 20(y − x²) = 0 e resta solo ∂f/∂x = −1: ‖∇f‖ = 1, venti volte meno che sulla parete. Anche qui −∇f = (1, 0) è orizzontale mentre il fondo sale verso (1, 1): l’angolo con la direzione del minimo è circa 56°.',
          en: 'On the floor y = x² the y component of the gradient is 20(y − x²) = 0 and only ∂f/∂x = −1 remains: ‖∇f‖ = 1, twenty times less than on the wall. Here too −∇f = (1, 0) is horizontal while the floor climbs toward (1, 1): the angle with the direction of the minimum is about 56°.',
        },
        expect: { gradient: [-1, 0], norm: 1, angleToMin: 56.31 },
      },
      {
        text: {
          it: 'Prova il punto (−1.5, 2.5).',
          en: 'Try the point (−1.5, 2.5).',
        },
        apply: { x: -1.5, y: 2.5 },
        explanation: {
          it: 'Il gradiente è (10, 5), quindi −∇f = (−10, −5) punta a sinistra, mentre il minimo è a destra e in basso: l’angolo è circa 122°, più di 90°. Un passo contro il gradiente abbassa f, ma può allontanarti dal minimo.',
          en: 'The gradient is (10, 5), so −∇f = (−10, −5) points left, while the minimum is to the right and below: the angle is about 122°, more than 90°. A step against the gradient lowers f, but it can take you farther from the minimum.',
        },
        expect: { gradient: [10, 5], norm: Math.sqrt(125), angleToMin: 122.471, descentAwayFromMin: true },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): GradientScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
