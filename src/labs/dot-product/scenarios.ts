import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { DotParams, Relation } from './model';

export interface DotPrompt extends GuidedPromptData<DotParams> {
  /** What the prompt must produce; checked by scenarios.test.ts (numbers to 3 decimals). */
  expect: { dot?: number; cos?: number; proj?: number; angle?: number; relation?: Relation };
}

export type DotScenario = ScenarioData<DotParams, DotPrompt>;

export const scenarios: DotScenario[] = [
  {
    id: 'easy',
    title: { it: 'Parallele, ortogonali, opposte', en: 'Parallel, perpendicular, opposite' },
    description: {
      it: 'Due frecce che partono dall’origine. Fai ruotare b e osserva come il prodotto scalare passa da positivo a zero a negativo, mentre il coseno resta tra −1 e 1.',
      en: 'Two arrows starting at the origin. Rotate b and watch the dot product go from positive to zero to negative, while the cosine stays between −1 and 1.',
    },
    params: { aAngle: 0, aLen: 3, bAngle: 0, bLen: 2 },
    prompts: [
      {
        text: {
          it: 'Porta l’angolo di b a 90°: quanto vale il prodotto scalare?',
          en: 'Set the angle of b to 90°: what is the dot product?',
        },
        apply: { bAngle: 90 },
        explanation: {
          it: 'Le frecce sono perpendicolari: b non ha nessuna componente lungo a, la sua proiezione è un punto e il prodotto scalare vale 0, qualunque siano le lunghezze.',
          en: 'The arrows are perpendicular: b has no component along a, its projection is a single point and the dot product is 0, whatever the lengths.',
        },
        expect: { dot: 0, cos: 0, angle: 90, relation: 'orthogonal' },
      },
      {
        text: {
          it: 'Ora portalo a 180°, in verso opposto ad a.',
          en: 'Now set it to 180°, pointing opposite to a.',
        },
        apply: { bAngle: 180 },
        explanation: {
          it: 'Il prodotto scalare è −6 = −(3 · 2): è negativo e il più basso possibile per queste lunghezze. Il coseno vale −1.',
          en: 'The dot product is −6 = −(3 · 2): negative and the lowest possible for these lengths. The cosine is −1.',
        },
        expect: { dot: -6, cos: -1, angle: 180, relation: 'opposite' },
      },
      {
        text: {
          it: 'Prova 60°, con lunghezze 3 e 2.',
          en: 'Try 60°, with lengths 3 and 2.',
        },
        apply: { bAngle: 60 },
        explanation: {
          it: 'Il prodotto scalare è 3 · 2 · cos 60° = 3 · 2 · 0.5 = 3, e il coseno vale 0.5: la proiezione di b su a è lunga 1, cioè metà di b.',
          en: 'The dot product is 3 · 2 · cos 60° = 3 · 2 · 0.5 = 3, and the cosine is 0.5: the projection of b on a is 1 long, half of b.',
        },
        expect: { dot: 3, cos: 0.5, proj: 1, angle: 60, relation: 'acute' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Proiezione e segno', en: 'Projection and sign' },
    description: {
      it: 'Il segmento verde è la proiezione di b sulla retta di a, cioè la sua «ombra». Il segno del prodotto scalare è il segno di quell’ombra; la sua lunghezza non dipende da quanto è lunga a.',
      en: 'The green segment is the projection of b onto the line of a, its “shadow”. The sign of the dot product is the sign of that shadow; its length does not depend on how long a is.',
    },
    params: { aAngle: 0, aLen: 3, bAngle: 40, bLen: 3 },
    prompts: [
      {
        text: {
          it: 'Porta l’angolo di b a 90°: dov’è finita la proiezione?',
          en: 'Set the angle of b to 90°: where did the projection go?',
        },
        apply: { bAngle: 90 },
        explanation: {
          it: 'L’ombra di b su a si riduce a un punto, l’origine: lunghezza 0 e prodotto scalare 0. Due frecce ortogonali non «si vedono» lungo l’altra.',
          en: 'The shadow of b on a shrinks to a point, the origin: length 0 and dot product 0. Two orthogonal arrows have no component along each other.',
        },
        expect: { proj: 0, dot: 0, relation: 'orthogonal' },
      },
      {
        text: {
          it: 'Ora 120°: cosa cambia nel segno?',
          en: 'Now 120°: what changes in the sign?',
        },
        apply: { bAngle: 120 },
        explanation: {
          it: 'Oltre 90° l’ombra cade dalla parte opposta di a: la proiezione è 3 · cos 120° = −1.5 e il prodotto scalare è 3 · (−1.5) = −4.5. Angolo ottuso, prodotto scalare negativo.',
          en: 'Past 90° the shadow falls on the other side of a: the projection is 3 · cos 120° = −1.5 and the dot product is 3 · (−1.5) = −4.5. Obtuse angle, negative dot product.',
        },
        expect: { proj: -1.5, dot: -4.5, angle: 120, relation: 'obtuse' },
      },
      {
        text: {
          it: 'Riporta b a 40° e accorcia a a lunghezza 1.',
          en: 'Put b back at 40° and shorten a to length 1.',
        },
        apply: { aLen: 1 },
        explanation: {
          it: 'La proiezione di b su a resta 3 · cos 40° ≈ 2.298: dipende solo da b e dall’angolo. Il prodotto scalare è ‖a‖ per la proiezione, quindi con ‖a‖ = 1 coincide con essa; con ‖a‖ = 3 valeva circa 6.894.',
          en: 'The projection of b on a stays 3 · cos 40° ≈ 2.298: it depends only on b and the angle. The dot product is ‖a‖ times the projection, so with ‖a‖ = 1 it equals it; with ‖a‖ = 3 it was about 6.894.',
        },
        expect: { proj: 2.298, dot: 2.298, angle: 40, relation: 'acute' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Prodotto scalare o coseno?', en: 'Dot product or cosine?' },
    description: {
      it: 'Allungare una freccia cambia il prodotto scalare ma non il coseno. Immagina che a sia una domanda e b un documento (o una parola) rappresentato da un vettore, come negli embedding: cerchi quello che punta nella stessa direzione.',
      en: 'Stretching an arrow changes the dot product but not the cosine. Imagine a is a query and b a document (or a word) represented by a vector, as in embeddings: you look for the one pointing the same way.',
    },
    params: { aAngle: 30, aLen: 2, bAngle: 75, bLen: 1.5 },
    prompts: [
      {
        text: {
          it: 'Raddoppia la lunghezza di b (da 1.5 a 3).',
          en: 'Double the length of b (from 1.5 to 3).',
        },
        apply: { bLen: 3 },
        explanation: {
          it: 'Il prodotto scalare raddoppia (da 2.12 a 4.24), il coseno resta 0.707: la direzione non è cambiata. Il prodotto scalare mescola direzione e lunghezza; il coseno guarda solo la direzione.',
          en: 'The dot product doubles (from 2.12 to 4.24) while the cosine stays at 0.707: the direction did not change. The dot product mixes direction and length; the cosine looks only at direction.',
        },
        expect: { dot: 4.243, cos: 0.707, angle: 45, relation: 'acute' },
      },
      {
        text: {
          it: 'Ora metti b a 80° con lunghezza 4: è più simile ad a di prima?',
          en: 'Now put b at 80° with length 4: is it more similar to a than before?',
        },
        apply: { bAngle: 80, bLen: 4 },
        explanation: {
          it: 'Il prodotto scalare sale a 5.14 (era 4.24 con b lunga 3, e 2.12 all’inizio), ma il coseno scende a 0.643 (era 0.707 in entrambi i casi): b punta in una direzione meno simile, solo che è più lunga. Se contasse la direzione, il prodotto scalare darebbe la risposta sbagliata.',
          en: 'The dot product rises to 5.14 (it was 4.24 with b of length 3, and 2.12 at the start) but the cosine drops to 0.643 (it was 0.707 both times): b points in a less similar direction, it is just longer. If direction is what matters, the dot product gives the wrong answer.',
        },
        expect: { dot: 5.142, cos: 0.643, angle: 50, relation: 'acute' },
      },
      {
        text: {
          it: 'Metti b a 35° con lunghezza 0.6, quasi nella direzione di a.',
          en: 'Put b at 35° with length 0.6, almost in the direction of a.',
        },
        apply: { bAngle: 35, bLen: 0.6 },
        explanation: {
          it: 'Il coseno è 0.996, il più alto finora (angolo di 5°), ma il prodotto scalare è solo 1.20 perché b è corta. Il coseno riconosce che le direzioni coincidono quasi del tutto; il prodotto scalare è basso per colpa della lunghezza.',
          en: 'The cosine is 0.996, the highest so far (5° apart), yet the dot product is only 1.20 because b is short. The cosine recognises that the directions almost coincide; the dot product is low because of the length.',
        },
        expect: { dot: 1.195, cos: 0.996, angle: 5, relation: 'acute' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): DotScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
