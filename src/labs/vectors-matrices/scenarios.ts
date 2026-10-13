import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { Mat2, Order, Regime, Vec2 } from './model';

export interface VmParams {
  /** The matrix the learner edits with the four sliders. */
  m: Mat2;
  /** Compose M with the fixed rotation F (only offered in the hard scenario). */
  compose: boolean;
  order: Order;
}

export interface VmPrompt extends GuidedPromptData<VmParams> {
  /** What the lab must show after "Try it"; checked by scenarios.test.ts. */
  expect: { image: Vec2; det: number; regime: Regime };
}

export type VmScenario = ScenarioData<VmParams, VmPrompt>;

/** Range of the four matrix entries. */
export const ENTRY_RANGE = { min: -4, max: 4, step: 0.05 } as const;

/** Matrix of the preview: only `b` moves; at b = 2 the determinant 1 − b/2 reaches 0 and the plane collapses. */
export const PREVIEW_MATRIX: Mat2 = { a: 1, b: 0.5, c: 0.5, d: 1 };
export const PREVIEW_B_RANGE = { min: -2, max: 2, step: 0.05 } as const;

const mat = (a: number, b: number, c: number, d: number): Mat2 => ({ a, b, c, d });

export const scenarios: VmScenario[] = [
  {
    id: 'easy',
    title: { it: 'Scalare gli assi', en: 'Scaling the axes' },
    description: {
      it: 'Una matrice diagonale allunga o accorcia ogni asse per conto suo: a decide quanto si allunga la direzione x, d quanto la direzione y. Il quadrato unitario diventa un rettangolo.',
      en: 'A diagonal matrix stretches or shrinks each axis on its own: a decides how much the x direction stretches, d how much the y direction does. The unit square becomes a rectangle.',
    },
    params: { m: mat(2, 0, 0, 1), compose: false, order: 'afterF' },
    prompts: [
      {
        text: {
          it: 'Porta la matrice all’identità: a = 1, b = 0, c = 0, d = 1.',
          en: 'Set the matrix to the identity: a = 1, b = 0, c = 0, d = 1.',
        },
        apply: { m: mat(1, 0, 0, 1) },
        explanation: {
          it: 'La griglia torna quella di partenza e il punto (1, 2) resta dov’è. L’identità è la trasformazione che non fa nulla: le sue colonne sono proprio î = (1, 0) e ĵ = (0, 1).',
          en: 'The grid goes back to the original one and the point (1, 2) stays where it was. The identity is the transformation that does nothing: its columns are exactly î = (1, 0) and ĵ = (0, 1).',
        },
        expect: { image: [1, 2], det: 1, regime: 'preserved' },
      },
      {
        text: {
          it: 'Imposta a = 2 e d = 3 (con b = c = 0).',
          en: 'Set a = 2 and d = 3 (with b = c = 0).',
        },
        apply: { m: mat(2, 0, 0, 3) },
        explanation: {
          it: 'Il punto (1, 2) finisce in (2·1, 3·2) = (2, 6). Il quadrato unitario diventa un rettangolo 2 × 3, quindi il determinante, cioè il fattore con cui si moltiplicano le aree, vale 2 · 3 = 6.',
          en: 'The point (1, 2) lands on (2·1, 3·2) = (2, 6). The unit square becomes a 2 × 3 rectangle, so the determinant, the factor by which areas are multiplied, is 2 · 3 = 6.',
        },
        expect: { image: [2, 6], det: 6, regime: 'stretched' },
      },
      {
        text: {
          it: 'Metti d = −1 e lascia a = 1 (con b = c = 0).',
          en: 'Set d = −1 and keep a = 1 (with b = c = 0).',
        },
        apply: { m: mat(1, 0, 0, -1) },
        explanation: {
          it: 'Un numero negativo ribalta l’asse: (1, 2) va in (1, −2), come in uno specchio posto sull’asse x. Le aree non cambiano ma il determinante vale −1: il segno dice che l’orientamento è stato invertito (ĵ ora sta “a destra” di î invece che a sinistra).',
          en: 'A negative number flips the axis: (1, 2) goes to (1, −2), as in a mirror placed on the x axis. Areas do not change but the determinant is −1: the sign says orientation was reversed (ĵ now sits “to the right” of î instead of the left).',
        },
        expect: { image: [1, -2], det: -1, regime: 'flipped' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Rotazioni e tagli', en: 'Rotations and shears' },
    description: {
      it: 'Con gli elementi fuori dalla diagonale la griglia non resta più allineata agli assi: ruota (le colonne restano perpendicolari e lunghe 1) oppure si inclina, in un taglio (shear).',
      en: 'With off-diagonal entries the grid no longer stays aligned with the axes: it rotates (the columns stay perpendicular and of length 1) or it slants, in a shear.',
    },
    params: { m: mat(0, -1, 1, 0), compose: false, order: 'afterF' },
    prompts: [
      {
        text: {
          it: 'Imposta una rotazione di circa 37°: a = d = 0.8, c = 0.6, b = −0.6.',
          en: 'Set a rotation of about 37°: a = d = 0.8, c = 0.6, b = −0.6.',
        },
        apply: { m: mat(0.8, -0.6, 0.6, 0.8) },
        explanation: {
          it: 'Il punto (1, 2) va in (−0.4, 2.2): ruota attorno all’origine ma la sua distanza resta √5, perché 0.4² + 2.2² = 5. Una rotazione non cambia né lunghezze né aree, e infatti det = 0.8·0.8 − (−0.6)·0.6 = 1.',
          en: 'The point (1, 2) goes to (−0.4, 2.2): it rotates about the origin but its distance stays √5, because 0.4² + 2.2² = 5. A rotation changes neither lengths nor areas, and indeed det = 0.8·0.8 − (−0.6)·0.6 = 1.',
        },
        expect: { image: [-0.4, 2.2], det: 1, regime: 'preserved' },
      },
      {
        text: {
          it: 'Imposta un taglio orizzontale: a = 1, b = 1, c = 0, d = 1.',
          en: 'Set a horizontal shear: a = 1, b = 1, c = 0, d = 1.',
        },
        apply: { m: mat(1, 1, 0, 1) },
        explanation: {
          it: 'î resta fermo e ĵ si inclina a (1, 1): (1, 2) = 1·î + 2·ĵ va in 1·(1, 0) + 2·(1, 1) = (3, 2). Il quadrato diventa un parallelogramma con la stessa base e la stessa altezza, quindi l’area è invariata: det = 1, anche se la forma è cambiata.',
          en: 'î stays put and ĵ tilts to (1, 1): (1, 2) = 1·î + 2·ĵ goes to 1·(1, 0) + 2·(1, 1) = (3, 2). The square becomes a parallelogram with the same base and height, so the area is unchanged: det = 1, even though the shape changed.',
        },
        expect: { image: [3, 2], det: 1, regime: 'preserved' },
      },
      {
        text: {
          it: 'Imposta a = −1, b = 0, c = 0, d = −1.',
          en: 'Set a = −1, b = 0, c = 0, d = −1.',
        },
        apply: { m: mat(-1, 0, 0, -1) },
        explanation: {
          it: 'È una rotazione di 180°: (1, 2) va in (−1, −2) e det = (−1)(−1) − 0 = +1. Confrontala con lo specchio dello scenario Facile (d = −1 da solo): ribaltare un solo asse dà det = −1, ribaltarli entrambi dà +1.',
          en: 'This is a 180° rotation: (1, 2) goes to (−1, −2) and det = (−1)(−1) − 0 = +1. Compare it with the mirror of the Easy scenario (d = −1 alone): flipping one axis gives det = −1, flipping both gives +1.',
        },
        expect: { image: [-1, -2], det: 1, regime: 'preserved' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Collasso e composizione', en: 'Collapse and composition' },
    description: {
      it: 'Qui la matrice M agisce insieme a una matrice fissa F, la rotazione di 90°. Il prodotto M F applica prima F e poi M; il prodotto F M fa il contrario. E se il determinante è 0, il piano viene schiacciato su una retta.',
      en: 'Here the matrix M acts together with a fixed matrix F, the 90° rotation. The product M F applies F first and then M; the product F M does the opposite. And if the determinant is 0, the plane is squashed onto a line.',
    },
    params: { m: mat(1, 1, 0, 1), compose: true, order: 'afterF' },
    prompts: [
      {
        text: {
          it: 'Scambia l’ordine: prima M (il taglio), poi F (la rotazione), cioè il prodotto F M.',
          en: 'Swap the order: M (the shear) first, then F (the rotation), that is the product F M.',
        },
        apply: { order: 'beforeF' },
        explanation: {
          it: 'Con M F il punto (1, 2) va in (−1, 1); con F M va in (−2, 3). Stesse due trasformazioni, ordine diverso, risultato diverso: il prodotto di matrici non è commutativo. Entrambi i prodotti hanno determinante 1·1 = 1, ma le matrici sono diverse.',
          en: 'With M F the point (1, 2) goes to (−1, 1); with F M it goes to (−2, 3). Same two transformations, different order, different result: matrix multiplication is not commutative. Both products have determinant 1·1 = 1, but the matrices are different.',
        },
        expect: { image: [-2, 3], det: 1, regime: 'preserved' },
      },
      {
        text: {
          it: 'Togli la composizione e imposta a = 1, b = 2, c = 2, d = 4.',
          en: 'Turn composition off and set a = 1, b = 2, c = 2, d = 4.',
        },
        apply: { m: mat(1, 2, 2, 4), compose: false },
        explanation: {
          it: 'Le colonne (1, 2) e (2, 4) sono parallele, quindi det = 1·4 − 2·2 = 0: tutto il piano viene schiacciato sulla retta y = 2x e il punto (1, 2) finisce in (5, 10). Da un’immagine non si può risalire al punto di partenza: la trasformazione non è invertibile.',
          en: 'The columns (1, 2) and (2, 4) are parallel, so det = 1·4 − 2·2 = 0: the whole plane is squashed onto the line y = 2x and the point (1, 2) lands on (5, 10). You cannot recover the starting point from an image: the transformation is not invertible.',
        },
        expect: { image: [5, 10], det: 0, regime: 'collapsed' },
      },
      {
        text: {
          it: 'Tieni la composizione M F e imposta a = 1, b = 2, c = 2, d = 4.',
          en: 'Keep the composition M F and set a = 1, b = 2, c = 2, d = 4.',
        },
        apply: { m: mat(1, 2, 2, 4) },
        explanation: {
          it: 'Il determinante del prodotto è det M · det F = 0 · 1 = 0, quindi il piano collassa ancora. In più, F manda (1, 2) in (−2, 1) e M manda proprio (−2, 1) nell’origine: (−2 + 2, −4 + 4) = (0, 0). Il punto di prova scompare nell’origine.',
          en: 'The determinant of the product is det M · det F = 0 · 1 = 0, so the plane still collapses. On top of that, F sends (1, 2) to (−2, 1) and M sends exactly (−2, 1) to the origin: (−2 + 2, −4 + 4) = (0, 0). The test point vanishes into the origin.',
        },
        expect: { image: [0, 0], det: 0, regime: 'collapsed' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): VmScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
