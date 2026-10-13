import type { Lang, LangText } from '../../i18n';
import type { Relation } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  aAngle: { it: 'Angolo di a', en: 'Angle of a' },
  aLen: { it: 'Lunghezza di a', en: 'Length of a' },
  bAngle: { it: 'Angolo di b', en: 'Angle of b' },
  bLen: { it: 'Lunghezza di b', en: 'Length of b' },
  controlsTitle: { it: 'Frecce (angolo e lunghezza)', en: 'Arrows (angle and length)' },
  readoutTitle: { it: 'Valori misurati', en: 'Measured values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  statusTitle: { it: 'Posizione delle frecce', en: 'Position of the arrows' },
  pickHint: {
    it: 'Trascina la punta di una freccia, oppure usa gli slider per spostarla con la tastiera.',
    en: 'Drag the tip of an arrow, or use the sliders to move it with the keyboard.',
  },
  previewHint: {
    it: 'Muovi l’angolo di b: φ = {phi}°, cos φ = {cos}, a·b = {dot}.',
    en: 'Move the angle of b: φ = {phi}°, cos φ = {cos}, a·b = {dot}.',
  },
  chartAria: {
    it: 'Piano con due frecce dall’origine. a: lunghezza {la}, angolo {aa}°. b: lunghezza {lb}, angolo {ba}°. Angolo tra le frecce {phi}°, prodotto scalare {dot}, coseno {cos}, proiezione di b su a {proj}. Si modificano con gli slider.',
    en: 'Plane with two arrows from the origin. a: length {la}, angle {aa}°. b: length {lb}, angle {ba}°. Angle between the arrows {phi}°, dot product {dot}, cosine {cos}, projection of b on a {proj}. Change them with the sliders.',
  },
  formulaCaption: {
    it: 'Il prodotto scalare e il coseno dello stesso angolo φ:',
    en: 'The dot product and the cosine of the same angle φ:',
  },
  legendA: { it: 'Freccia a (cerchio)', en: 'Arrow a (circle)' },
  legendB: { it: 'Freccia b (quadrato)', en: 'Arrow b (square)' },
  legendProj: { it: 'Proiezione di b su a (ombra)', en: 'Projection of b on a (shadow)' },
  legendPerp: { it: 'Perpendicolare da b alla retta di a', en: 'Perpendicular from b to the line of a' },
  legendArc: { it: 'Angolo φ tra le frecce', en: 'Angle φ between the arrows' },
  howToRead: {
    it: 'Le due frecce partono dall’origine. Il segmento verde spesso è la proiezione di b sulla retta di a (la linea punteggiata): è lunga ‖b‖ cos φ, con segno, e il prodotto scalare è questa lunghezza moltiplicata per ‖a‖. Se la proiezione cade dalla parte opposta ad a il prodotto scalare è negativo; se è un punto, vale 0. L’arco è l’angolo φ. Il coseno è il prodotto scalare delle due frecce dopo averle riportate a lunghezza 1: ignora le lunghezze. Allunga una freccia con lo slider: il prodotto scalare cambia, il coseno no.',
    en: 'Both arrows start at the origin. The thick green segment is the projection of b onto the line of a (the dotted line): its signed length is ‖b‖ cos φ, and the dot product is that length times ‖a‖. If the projection falls on the side opposite to a the dot product is negative; if it is a single point the dot product is 0. The arc is the angle φ. The cosine is the dot product of the two arrows after rescaling them to length 1: it ignores the lengths. Stretch an arrow with its slider: the dot product changes, the cosine does not.',
  },
  relation: {
    parallel: {
      label: { it: 'Parallele, stesso verso', en: 'Parallel, same direction' },
      hint: {
        it: 'Il coseno vale 1 e il prodotto scalare è il più alto possibile per queste lunghezze: ‖a‖‖b‖.',
        en: 'The cosine is 1 and the dot product is as high as it can be for these lengths: ‖a‖‖b‖.',
      },
    },
    acute: {
      label: { it: 'Angolo acuto', en: 'Acute angle' },
      hint: {
        it: 'Prodotto scalare positivo: b ha una componente nel verso di a.',
        en: 'Positive dot product: b has a component in the direction of a.',
      },
    },
    orthogonal: {
      label: { it: 'Perpendicolari', en: 'Perpendicular' },
      hint: {
        it: 'Prodotto scalare 0 e coseno 0: b non ha nessuna componente lungo a.',
        en: 'Dot product 0 and cosine 0: b has no component along a.',
      },
    },
    obtuse: {
      label: { it: 'Angolo ottuso', en: 'Obtuse angle' },
      hint: {
        it: 'Prodotto scalare negativo: la componente di b lungo a ha verso opposto ad a.',
        en: 'Negative dot product: the component of b along a points opposite to a.',
      },
    },
    opposite: {
      label: { it: 'Parallele, verso opposto', en: 'Parallel, opposite direction' },
      hint: {
        it: 'Il coseno vale −1 e il prodotto scalare è il più basso possibile: −‖a‖‖b‖.',
        en: 'The cosine is −1 and the dot product is as low as it can be: −‖a‖‖b‖.',
      },
    },
  } satisfies Record<Relation, { label: LangText; hint: LangText }>,
} as const;
