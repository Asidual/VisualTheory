import type { Lang, LangText } from '../../i18n';
import type { Relation } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  startX: { it: 'Punto: x', en: 'Point: x' },
  startY: { it: 'Punto: y', en: 'Point: y' },
  direction: { it: 'Direzione di u: ω', en: 'Direction of u: ω' },
  previewSlider: { it: 'Posizione sulla curva di livello', en: 'Position on the level curve' },
  controlsTitle: { it: 'Punto e direzione', en: 'Point and direction' },
  readoutTitle: { it: 'Valori nel punto', en: 'Values at the point' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  statusTitle: { it: 'Che cosa succede in questa direzione', en: 'What happens in this direction' },
  pickHint: {
    it: 'Clicca o trascina sul grafico per spostare il punto (oppure usa gli slider x e y).',
    en: 'Click or drag on the chart to move the point (or use the x and y sliders).',
  },
  previewHint: {
    it: 'Muovi il punto lungo la curva di livello: la freccia del gradiente resta perpendicolare alla curva.',
    en: 'Move the point along the level curve: the gradient arrow stays perpendicular to the curve.',
  },
  noMinimum: { it: '—', en: '—' },
  contourAria: {
    it: 'Curve di livello di f(x, y) = {f}. Punto ({x}, {y}), f = {value}. Gradiente {grad} di lunghezza {norm}, perpendicolare alla curva di livello.',
    en: 'Contour lines of f(x, y) = {f}. Point ({x}, {y}), f = {value}. Gradient {grad} of length {norm}, perpendicular to the level curve.',
  },
  contourAriaFlat: {
    it: 'Curve di livello di f(x, y) = {f}. Punto ({x}, {y}), f = {value}. Il gradiente è nullo: nessuna freccia.',
    en: 'Contour lines of f(x, y) = {f}. Point ({x}, {y}), f = {value}. The gradient is zero: no arrow.',
  },
  overlayAria: {
    it: 'Frecce nel punto scelto',
    en: 'Arrows at the chosen point',
  },
  surfaceAria: {
    it: 'Superficie 3D di f(x, y) = {f} con il punto scelto; trascina per ruotare, scorri per ingrandire. Con la tastiera: frecce per ruotare, + e − per lo zoom.',
    en: '3D surface of f(x, y) = {f} with the chosen point; drag to rotate, scroll to zoom. With the keyboard: arrow keys rotate, + and − zoom.',
  },
  legendPoint: { it: 'Punto scelto', en: 'Chosen point' },
  legendGradient: { it: 'Gradiente ∇f', en: 'Gradient ∇f' },
  legendPartialX: { it: 'Componente ∂f/∂x', en: 'Component ∂f/∂x' },
  legendPartialY: { it: 'Componente ∂f/∂y', en: 'Component ∂f/∂y' },
  legendDirection: { it: 'Direzione u', en: 'Direction u' },
  legendTangent: { it: 'Tangente alla curva di livello', en: 'Tangent to the level curve' },
  legendMin: { it: 'Minimo', en: 'Minimum' },
  legendSaddle: { it: 'Punto di sella', en: 'Saddle point' },
  howToRead: {
    it: 'Le linee sono curve di livello di f: lungo ciascuna la funzione ha lo stesso valore (viola scuro = valori bassi, giallo = alti). Nel punto scelto la freccia spessa è il gradiente ∇f: è perpendicolare alla curva di livello (il quadratino lo ricorda) e punta verso l’alto. Le due frecce tratteggiate sono le sue componenti, le derivate parziali ∂f/∂x e ∂f/∂y. La freccia verde è la direzione u scelta con lo slider ω: D_u f dice quanto sale f per ogni unità di cammino in quella direzione. La lunghezza della freccia cresce con ‖∇f‖ ma è compressa: il valore esatto è nell’elenco dei valori nel punto. Nella valle stretta le linee sono curve di livello a valori che crescono in modo quadratico, per far vedere la valle.',
    en: 'The lines are contour lines of f: along each one the function has the same value (dark purple = low values, yellow = high). At the chosen point the thick arrow is the gradient ∇f: it is perpendicular to the level curve (the little square reminds you) and points uphill. The two dashed arrows are its components, the partial derivatives ∂f/∂x and ∂f/∂y. The green arrow is the direction u set with the ω slider: D_u f tells how fast f rises per unit of distance in that direction. The arrow length grows with ‖∇f‖ but is compressed: the exact value is in the list of values at the point. In the narrow valley the lines are level curves at values that grow quadratically, to make the valley visible.',
  },
  relation: {
    flat: {
      label: { it: 'Gradiente nullo', en: 'Zero gradient' },
      hint: {
        it: 'Qui f è piatta al primo ordine in ogni direzione: è un punto critico, ma non per forza un minimo.',
        en: 'Here f is flat to first order in every direction: a critical point, but not necessarily a minimum.',
      },
    },
    ascent: {
      label: { it: 'Massima salita', en: 'Steepest ascent' },
      hint: {
        it: 'u è parallelo al gradiente: D_u f = ‖∇f‖, il massimo possibile.',
        en: 'u is parallel to the gradient: D_u f = ‖∇f‖, the largest possible value.',
      },
    },
    descent: {
      label: { it: 'Massima discesa', en: 'Steepest descent' },
      hint: {
        it: 'u è opposta al gradiente: D_u f = −‖∇f‖, f scende il più in fretta possibile.',
        en: 'u is opposite to the gradient: D_u f = −‖∇f‖, f falls as fast as possible.',
      },
    },
    level: {
      label: { it: 'Lungo la curva di livello', en: 'Along the level curve' },
      hint: {
        it: 'u è perpendicolare al gradiente: D_u f ≈ 0, f non cambia al primo ordine.',
        en: 'u is perpendicular to the gradient: D_u f ≈ 0, f does not change to first order.',
      },
    },
    up: {
      label: { it: 'f sale', en: 'f rises' },
      hint: {
        it: 'u forma con il gradiente un angolo minore di 90°: D_u f > 0, ma meno di ‖∇f‖.',
        en: 'u makes an angle smaller than 90° with the gradient: D_u f > 0, but less than ‖∇f‖.',
      },
    },
    down: {
      label: { it: 'f scende', en: 'f falls' },
      hint: {
        it: 'u forma con il gradiente un angolo maggiore di 90°: D_u f < 0.',
        en: 'u makes an angle larger than 90° with the gradient: D_u f < 0.',
      },
    },
  } satisfies Record<Relation, { label: LangText; hint: LangText }>,
} as const;
