import type { Lang, LangText } from '../../i18n';
import type { Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  entryA: { it: 'a · x di î', en: 'a · x of î' },
  entryB: { it: 'b · x di ĵ', en: 'b · x of ĵ' },
  entryC: { it: 'c · y di î', en: 'c · y of î' },
  entryD: { it: 'd · y di ĵ', en: 'd · y of ĵ' },
  previewB: { it: 'b · x di ĵ', en: 'b · x of ĵ' },
  previewHint: {
    it: 'Muovi b: la griglia si deforma. Quando arriva a 2 il determinante diventa 0 e tutto il piano si schiaccia su una retta.',
    en: 'Move b: the grid deforms. When it reaches 2 the determinant becomes 0 and the whole plane is squashed onto a line.',
  },
  controlsTitle: { it: 'La matrice', en: 'The matrix' },
  controlsNote: {
    it: 'Ogni colonna dice dove va un vettore base: (a, c) è dove finisce î, (b, d) è dove finisce ĵ.',
    en: 'Each column says where a basis vector goes: (a, c) is where î lands, (b, d) is where ĵ lands.',
  },
  composeTitle: { it: 'Composizione con F (rotazione di 90°)', en: 'Composition with F (90° rotation)' },
  composeToggle: { it: 'Componi M con F', en: 'Compose M with F' },
  composeAfter: { it: 'M F · prima F, poi M', en: 'M F · F first, then M' },
  composeBefore: { it: 'F M · prima M, poi F', en: 'F M · M first, then F' },
  composeOrder: { it: 'Ordine della composizione', en: 'Order of the composition' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  chartTitle: { it: 'Il piano dopo la trasformazione', en: 'The plane after the transformation' },
  equationTitle: { it: 'Matrice e punto di prova (1, 2)', en: 'Matrix and test point (1, 2)' },
  chartAria: {
    it: 'Griglia del piano dopo la trasformazione con la matrice {matrix}. î va in {i}, ĵ va in {j}; il punto (1, 2) va in {p}. Determinante {det}.',
    en: 'Plane grid after the transformation with the matrix {matrix}. î goes to {i}, ĵ goes to {j}; the point (1, 2) goes to {p}. Determinant {det}.',
  },
  labelI: { it: 'î', en: 'î' },
  labelJ: { it: 'ĵ', en: 'ĵ' },
  labelX: { it: 'x', en: 'x' },
  labelImage: { it: 'M x', en: 'M x' },
  labelImageComposed: { it: 'T x', en: 'T x' },
  legendRef: { it: 'Griglia originale', en: 'Original grid' },
  legendGrid: { it: 'Griglia trasformata', en: 'Transformed grid' },
  legendI: { it: 'Immagine di î (prima colonna)', en: 'Image of î (first column)' },
  legendJ: { it: 'Immagine di ĵ (seconda colonna)', en: 'Image of ĵ (second column)' },
  legendSquare: { it: 'Immagine del quadrato unitario (area = |det|)', en: 'Image of the unit square (area = |det|)' },
  legendSquareFlipped: { it: 'Quadrato ribaltato (det < 0)', en: 'Flipped square (det < 0)' },
  legendPoint: { it: 'Punto di prova x = (1, 2)', en: 'Test point x = (1, 2)' },
  legendImage: { it: 'La sua immagine', en: 'Its image' },
  howToRead: {
    it: 'Le linee tratteggiate grigie sono la griglia originale; quelle colorate sono le stesse linee dopo la trasformazione. Le due frecce sono le immagini dei vettori base î e ĵ: le loro coordinate sono le colonne della matrice. Ogni punto del piano finisce dove lo mandano le due frecce: (1, 2) = 1·î + 2·ĵ va in 1·(prima colonna) + 2·(seconda colonna). Il parallelogramma è l’immagine del quadrato unitario e la sua area (con segno) è il determinante. Se le due frecce sono parallele, il parallelogramma si appiattisce e la griglia collassa su una retta.',
    en: 'The dashed grey lines are the original grid; the colored ones are the same lines after the transformation. The two arrows are the images of the basis vectors î and ĵ: their coordinates are the columns of the matrix. Every point of the plane lands where the two arrows send it: (1, 2) = 1·î + 2·ĵ goes to 1·(first column) + 2·(second column). The parallelogram is the image of the unit square and its signed area is the determinant. If the two arrows are parallel, the parallelogram flattens and the grid collapses onto a line.',
  },
  regime: {
    collapsed: {
      label: { it: 'Collasso: det = 0', en: 'Collapse: det = 0' },
      hint: {
        it: 'Le due colonne sono parallele: il piano viene schiacciato su una retta (o su un punto) e non si può più tornare indietro.',
        en: 'The two columns are parallel: the plane is squashed onto a line (or a point) and there is no way back.',
      },
    },
    flipped: {
      label: { it: 'Orientamento ribaltato: det = {det}', en: 'Orientation flipped: det = {det}' },
      hint: {
        it: 'Il determinante è negativo: la griglia è ribaltata come in uno specchio. Le aree si moltiplicano per |det| = {abs}.',
        en: 'The determinant is negative: the grid is flipped as in a mirror. Areas are multiplied by |det| = {abs}.',
      },
    },
    preserved: {
      label: { it: 'Aree invariate: det = 1', en: 'Areas preserved: det = 1' },
      hint: {
        it: 'Il quadrato unitario cambia forma (o no) ma la sua area resta 1.',
        en: 'The unit square may change shape, but its area stays 1.',
      },
    },
    stretched: {
      label: { it: 'Aree ingrandite: det = {det}', en: 'Areas enlarged: det = {det}' },
      hint: {
        it: 'Ogni area viene moltiplicata per {det}.',
        en: 'Every area is multiplied by {det}.',
      },
    },
    shrunk: {
      label: { it: 'Aree ridotte: det = {det}', en: 'Areas reduced: det = {det}' },
      hint: {
        it: 'Ogni area viene moltiplicata per {det}: il piano si restringe.',
        en: 'Every area is multiplied by {det}: the plane shrinks.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,
} as const;
