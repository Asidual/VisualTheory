import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export type StatusKind = 'none' | 'shrunk' | 'sparse' | 'allZero';

export const strings = {
  penaltyGroup: { it: 'Tipo di penalità', en: 'Penalty type' },
  penaltyL1: { it: 'L1 lasso', en: 'L1 lasso' },
  penaltyL2: { it: 'L2 ridge', en: 'L2 ridge' },
  penaltyElastic: { it: 'Elastic net', en: 'Elastic net' },
  lambda: { it: 'Forza della penalità λ', en: 'Penalty strength λ' },
  mix: { it: 'Mix α (0 = L2, 1 = L1)', en: 'Mix α (0 = L2, 1 = L1)' },
  controlsTitle: { it: 'Penalità', en: 'Penalty' },
  readoutTitle: { it: 'Valori correnti', en: 'Current values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  contourTitle: { it: 'Vista geometrica: due pesi', en: 'Geometric view: two weights' },
  pathTitle: { it: 'Percorsi di otto coefficienti', en: 'Paths of eight coefficients' },
  axesHint: {
    it: 'Asse orizzontale: θ₁. Asse verticale: θ₂. Il pallino è sempre il minimizzatore per il λ scelto.',
    en: 'Horizontal axis: θ₁. Vertical axis: θ₂. The dot is always the minimizer for the chosen λ.',
  },
  previewHint: {
    it: 'Muovi λ: il minimizzatore (pallino) scivola lungo il percorso arancione e, con la penalità L1, finisce su uno spigolo del rombo scuro, dove un peso vale esattamente zero.',
    en: 'Move λ: the minimizer (dot) slides along the orange path and, with the L1 penalty, ends on a corner of the dark diamond, where one weight is exactly zero.',
  },
  previewState: {
    it: 'θ₁ = {t1}, θ₂ = {t2} · pesi esattamente zero: {z}',
    en: 'θ₁ = {t1}, θ₂ = {t2} · weights exactly zero: {z}',
  },
  pathXLabel: { it: 'log₁₀ λ (scala logaritmica)', en: 'log₁₀ λ (log scale)' },
  pathYLabel: { it: 'coefficiente θⱼ', en: 'coefficient θⱼ' },
  contourAria: {
    it: 'Curve di livello della loss sui pesi θ₁ e θ₂, con il bordo della regione permessa dalla penalità {penalty} e il percorso di regolarizzazione. Minimizzatore: θ₁ = {t1}, θ₂ = {t2}; pesi esattamente zero: {z}.',
    en: 'Contour lines of the loss over the weights θ₁ and θ₂, with the boundary of the region allowed by the {penalty} penalty and the regularization path. Minimizer: θ₁ = {t1}, θ₂ = {t2}; weights exactly zero: {z}.',
  },
  pathAria: {
    it: 'Percorsi dei coefficienti in funzione di log10 λ con la penalità {penalty}. Al λ scelto, coefficienti esattamente zero: {z} su 8.',
    en: 'Coefficient paths against log10 λ with the {penalty} penalty. At the chosen λ, coefficients exactly zero: {z} of 8.',
  },
  legendMin: { it: 'Minimo della sola loss (senza penalità)', en: 'Minimum of the loss alone (no penalty)' },
  legendEnd: { it: 'Minimizzatore con la penalità', en: 'Minimizer with the penalty' },
  legendContour: { it: 'Curve di livello della loss (viola = bassa)', en: 'Loss contour lines (purple = low)' },
  legendBall: { it: 'Bordo della regione permessa (cerchio L2, rombo L1)', en: 'Boundary of the allowed region (L2 circle, L1 diamond)' },
  legendLevel: { it: 'Curva di livello della loss che tocca il bordo', en: 'Loss contour that touches the boundary' },
  legendTrail: { it: 'Percorso di regolarizzazione (λ da 0.001 a 10)', en: 'Regularization path (λ from 0.001 to 10)' },
  legendCursor: { it: 'Linea verticale tratteggiata: λ scelto', en: 'Dashed vertical line: chosen λ' },
  howToRead: {
    it: 'Il grafico grande mostra la loss ℒ al variare di due pesi, θ₁ e θ₂: le curve colorate uniscono i punti con la stessa loss (viola = bassa, giallo = alta) e la stella è il loro minimo, cioè la soluzione senza penalità. La penalità, scritta in forma di vincolo, permette solo i pesi dentro una regione centrata nell’origine (un cerchio per L2, un rombo per L1): il bordo scuro è disegnato proprio con la dimensione per cui tocca la curva di livello tratteggiata, e il punto di contatto, il pallino pieno, è il minimizzatore. Aumentando λ la regione si restringe e il minimizzatore percorre la linea arancione. Il rombo L1 ha gli spigoli sugli assi: se il contatto avviene su uno spigolo, un peso vale esattamente zero. Il grafico piccolo mostra, per un altro modello con 8 feature, tutti i coefficienti in funzione di log10 λ (colorati: feature che contano davvero; grigi: feature inutili); con L1 le curve si schiacciano a zero una dopo l’altra e ci restano, con L2 si avvicinano a zero senza raggiungerlo. Le coppie di feature gemelle hanno lo stesso colore, la seconda tratteggiata.',
    en: 'The large chart shows the loss ℒ as two weights, θ₁ and θ₂, vary: each coloured curve joins the points with the same loss (purple = low, yellow = high) and the star is their minimum, the solution without a penalty. The penalty, written as a constraint, allows only the weights inside a region centred on the origin (a circle for L2, a diamond for L1): the dark boundary is drawn with exactly the size at which it touches the dashed loss contour, and the contact point, the filled dot, is the minimizer. Raising λ shrinks the region and the minimizer follows the orange line. The L1 diamond has its corners on the axes: if the contact happens at a corner, one weight is exactly zero. The small chart shows, for another model with 8 features, every coefficient against log10 λ (coloured: features that really matter; grey: useless features); with L1 the curves are squashed to zero one after another and stay there, with L2 they approach zero without reaching it. Twin features share a colour, the second one dashed.',
  },
  status: {
    none: {
      label: { it: 'Penalità quasi nulla', en: 'Almost no penalty' },
      hint: {
        it: 'Il minimizzatore coincide con il minimo della sola loss (la stella).',
        en: 'The minimizer coincides with the minimum of the loss alone (the star).',
      },
    },
    shrunk: {
      label: { it: 'Pesi ridotti, nessuno a zero', en: 'Weights shrunk, none zero' },
      hint: {
        it: 'Il minimizzatore è più vicino all’origine della stella, ma i due pesi sono diversi da zero.',
        en: 'The minimizer is closer to the origin than the star, but both weights are nonzero.',
      },
    },
    sparse: {
      label: { it: 'Soluzione sparsa', en: 'Sparse solution' },
      hint: {
        it: 'Il peso {w} è esattamente zero: il minimizzatore sta su un asse, in uno spigolo del rombo.',
        en: 'Weight {w} is exactly zero: the minimizer sits on an axis, at a corner of the diamond.',
      },
    },
    allZero: {
      label: { it: 'Tutti i pesi sono zero', en: 'All weights are zero' },
      hint: {
        it: 'La regione permessa è un punto: il modello predice sempre la media dei dati (troppa regolarizzazione).',
        en: 'The allowed region is a single point: the model always predicts the data mean (too much regularization).',
      },
    },
  } satisfies Record<StatusKind, { label: LangText; hint: LangText }>,
} as const;

export const penaltyNames: Record<'l1' | 'l2' | 'elastic', LangText> = {
  l1: strings.penaltyL1,
  l2: strings.penaltyL2,
  elastic: strings.penaltyElastic,
};
