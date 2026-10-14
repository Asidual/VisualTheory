import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { BRUSH_DEFAULT } from './model';
import type { MnistParams } from './scene';

/** What a prompt promises will happen; checked by scenarios.test.ts against the real weights. */
export type Claim =
  /** The most probable digit is `digit` with a probability in [minP, maxP]. */
  | { kind: 'top'; digit: number; minP: number; maxP?: number }
  /** The two most probable digits are exactly `digits`, each with at least `minEach`, at most `maxGap` apart. */
  | { kind: 'duel'; digits: readonly [number, number]; minEach: number; maxGap: number }
  /** Same ten probabilities as with the same parameters but `versus` replaced (up to `tolerance`). */
  | { kind: 'unchanged'; versus: 'no-shift' | 'preprocessing-on'; tolerance: number };

export interface MnistPrompt extends GuidedPromptData<MnistParams> {
  expect: Claim;
}

export type MnistScenario = ScenarioData<MnistParams, MnistPrompt>;

const base: MnistParams = { sample: null, template: null, shift: [0, 0], preprocessing: true, brush: BRUSH_DEFAULT };

export const scenarios: MnistScenario[] = [
  {
    id: 'easy',
    title: { it: 'Una cifra pulita', en: 'A clean digit' },
    description: {
      it: 'Una cifra pulita del test di MNIST, già ritagliata e centrata come quelle su cui la rete è stata addestrata. Guarda le dieci barre e le mappe: una barra sale quasi al 100%, le altre restano a zero.',
      en: 'A clean digit from the MNIST test set, already cropped and centered like the ones the network was trained on. Watch the ten bars and the maps: one bar rises to almost 100% and the others stay at zero.',
    },
    params: { ...base, sample: 'd3' },
    prompts: [
      {
        text: { it: 'Carica il 7 pulito.', en: 'Load the clean 7.' },
        apply: { sample: 'd7' },
        explanation: {
          it: 'La barra del 7 arriva a praticamente 100% e le altre nove restano a zero: il punteggio (logit) del 7 è molto più alto di tutti gli altri e la softmax lo trasforma in una probabilità vicinissima a 1.',
          en: 'The 7 bar reaches practically 100% and the other nine stay at zero: the score (logit) of the 7 is far above all the others and the softmax turns it into a probability very close to 1.',
        },
        expect: { kind: 'top', digit: 7, minP: 0.999 },
      },
      {
        text: { it: 'Sposta il 7 di 4 pixel a destra, con il pre-trattamento acceso.', en: 'Move the 7 four pixels to the right, with preprocessing on.' },
        apply: { sample: 'd7', shift: [4, 0], preprocessing: true },
        explanation: {
          it: 'Il disegno si è spostato, ma l’immagine 28 × 28 che entra nella rete è identica: il pre-trattamento ritaglia l’inchiostro e lo ricentra, quindi le probabilità non cambiano (7 al 100%). Guarda il baricentro nel pannello: resta intorno a 14.',
          en: 'The drawing moved, but the 28 × 28 image entering the network is identical: preprocessing crops the ink and recenters it, so the probabilities do not change (7 at 100%). Check the center of mass in the panel: it stays around 14.',
        },
        expect: { kind: 'unchanged', versus: 'no-shift', tolerance: 1e-9 },
      },
      {
        text: { it: 'Spegni il pre-trattamento sul 3 pulito.', en: 'Switch preprocessing off on the clean 3.' },
        apply: { sample: 'd3', shift: [0, 0], preprocessing: false },
        explanation: {
          it: 'Non cambia nulla: le cifre di MNIST sono già ritagliate e centrate, quindi il pre-trattamento le lascia come sono. Serve per i disegni tuoi, che non lo sono.',
          en: 'Nothing changes: MNIST digits are already cropped and centered, so preprocessing leaves them as they are. It matters for your own drawings, which are not.',
        },
        expect: { kind: 'unchanged', versus: 'preprocessing-on', tolerance: 1e-3 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Una cifra ambigua', en: 'An ambiguous digit' },
    description: {
      it: 'Cifre che anche la rete trova ambigue: due barre quasi alla pari. La probabilità non è una verità, misura quanto la rete è convinta. Qui non lo è.',
      en: 'Digits that the network also finds ambiguous: two bars almost level. A probability is not the truth, it measures how convinced the network is. Here it is not.',
    },
    params: { ...base, sample: 'a1' },
    prompts: [
      {
        text: { it: 'Carica il 4 che somiglia a un 9.', en: 'Load the 4 that looks like a 9.' },
        apply: { sample: 'a1' },
        explanation: {
          it: 'L’etichetta dice 4, ma la parte alta è chiusa come l’anello di un 9. La rete assegna 48.3% al 9 e 47.6% al 4: due barre quasi alla pari e un esito che dipende da un soffio. È uno dei 123 errori su 10 000 cifre di test.',
          en: 'The label says 4, but the top is closed like the loop of a 9. The network gives 48.3% to the 9 and 47.6% to the 4: two bars almost level, and an outcome that hangs by a thread. It is one of the 123 errors out of 10,000 test digits.',
        },
        expect: { kind: 'duel', digits: [9, 4], minEach: 0.45, maxGap: 0.02 },
      },
      {
        text: { it: 'Carica il 7 che somiglia a un 1.', en: 'Load the 7 that looks like a 1.' },
        apply: { sample: 'a2' },
        explanation: {
          it: 'Un lungo tratto verticale, tipico dell’1, con un trattino orizzontale in alto che lo fa sembrare un 7. Qui la rete indovina, ma con il 58.4% contro circa il 40%: la risposta giusta non è sempre una risposta sicura.',
          en: 'A long vertical stroke, typical of a 1, with a short horizontal bar on top that makes it look like a 7. Here the network is right, but with 58.4% against about 40%: a correct answer is not always a confident one.',
        },
        expect: { kind: 'duel', digits: [7, 1], minEach: 0.35, maxGap: 0.25 },
      },
      {
        text: { it: 'Sposta il 4 ambiguo di 4 pixel a destra, con il pre-trattamento acceso.', en: 'Move the ambiguous 4 four pixels to the right, with preprocessing on.' },
        apply: { sample: 'a1', shift: [4, 0], preprocessing: true },
        explanation: {
          it: 'Le due barre restano esattamente le stesse (48.3% e 47.6%): l’ambiguità sta nella forma della cifra, non nella sua posizione, e il pre-trattamento ha annullato lo spostamento.',
          en: 'The two bars stay exactly the same (48.3% and 47.6%): the ambiguity is in the shape of the digit, not in its position, and preprocessing cancelled the shift.',
        },
        expect: { kind: 'unchanged', versus: 'no-shift', tolerance: 1e-9 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Fuori centro, senza pre-trattamento', en: 'Off-center, no preprocessing' },
    description: {
      it: 'Un 2 sottile, spostato in basso a destra, con il pre-trattamento spento. La rete è stata addestrata solo su cifre centrate: fuori da quella distribuzione può sbagliare con grande sicurezza.',
      en: 'A thin 2, moved down and to the right, with preprocessing off. The network was trained only on centered digits: outside that distribution it can be wrong with great confidence.',
    },
    params: {
      ...base,
      template: { id: 'two', radius: 4 },
      shift: [5, 3],
      preprocessing: false,
      brush: 4,
    },
    prompts: [
      {
        text: { it: 'Accendi il pre-trattamento.', en: 'Switch preprocessing on.' },
        apply: { preprocessing: true },
        explanation: {
          it: 'Il disegno viene ritagliato, scalato e ricentrato: la rete lo riconosce come 2 con il 98.2%. Prima, fuori centro, diceva 5 con il 92.3%.',
          en: 'The drawing is cropped, scaled and recentered: the network recognizes a 2 with 98.2%. Before, off-center, it said 5 with 92.3%.',
        },
        expect: { kind: 'top', digit: 2, minP: 0.95 },
      },
      {
        text: { it: 'Riporta il disegno al centro (spostamento 0, 0) lasciando il pre-trattamento spento.', en: 'Move the drawing back to the center (shift 0, 0), leaving preprocessing off.' },
        apply: { shift: [0, 0], preprocessing: false },
        explanation: {
          it: 'Anche senza pre-trattamento, al centro la rete torna a dire 2 (90.3%). Quindi a ingannarla non era il tratto sottile ma la posizione: nessuna cifra di addestramento stava così in basso a destra.',
          en: 'Even without preprocessing, at the center the network says 2 again (90.3%). So it was not the thin stroke that fooled it but the position: no training digit sat this far down and to the right.',
        },
        expect: { kind: 'top', digit: 2, minP: 0.85, maxP: 0.95 },
      },
      {
        text: { it: 'Ispessisci il tratto (pennello 11) lasciando la cifra fuori centro e il pre-trattamento spento.', en: 'Thicken the stroke (brush 11), leaving the digit off-center and preprocessing off.' },
        apply: { template: { id: 'two', radius: 11 }, shift: [5, 3], preprocessing: false, brush: 11 },
        explanation: {
          it: 'Un tratto più spesso non basta: la rete dice ancora 5, ora con il 98.2%. Più sicura di prima e ugualmente sbagliata. La probabilità alta non garantisce nulla quando l’ingresso è diverso dai dati di addestramento.',
          en: 'A thicker stroke is not enough: the network still says 5, now with 98.2%. More confident than before and just as wrong. A high probability guarantees nothing when the input differs from the training data.',
        },
        expect: { kind: 'top', digit: 5, minP: 0.95 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): MnistScenario {
  return scenarios.find((s) => s.id === id) ?? scenarios[0];
}
