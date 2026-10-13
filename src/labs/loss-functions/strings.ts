import type { Lang, LangText } from '../../i18n';
import type { LossView, Situation } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // Controls
  prediction: { it: 'Predizione ŷ', en: 'Prediction ŷ' },
  logit: { it: 'Logit z', en: 'Logit z' },
  logitK: { it: 'Logit z{k}', en: 'Logit z{k}' },
  target: { it: 'Valore vero y', en: 'True value y' },
  targetOption: { it: 'y = {y}', en: 'y = {y}' },
  trueClass: { it: 'Classe vera', en: 'True class' },
  classOption: { it: 'Classe {k}', en: 'Class {k}' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori correnti', en: 'Current values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  chartMode: { it: 'Cosa mostrare nel grafico', en: 'What the chart shows' },
  modeLoss: { it: 'Perdita', en: 'Loss' },
  modeGradient: { it: 'Gradiente', en: 'Gradient' },
  dragHint: {
    it: 'Trascina il punto sull’asse, oppure usa il cursore.',
    en: 'Drag the handle on the axis, or use the slider.',
  },
  previewHint: {
    it: 'Il valore vero è y = 1. Muovi la predizione ŷ e guarda come cambiano le tre perdite.',
    en: 'The true value is y = 1. Move the prediction ŷ and watch the three losses change.',
  },
  previewValues: {
    it: 'ŷ = {p}: MSE {mse} · MAE {mae} · BCE {bce}',
    en: 'ŷ = {p}: MSE {mse} · MAE {mae} · BCE {bce}',
  },

  // Chart axes
  axisPrediction: { it: 'predizione ŷ', en: 'prediction ŷ' },
  axisLogit: { it: 'logit z', en: 'logit z' },
  axisLoss: { it: 'perdita', en: 'loss' },
  axisGradientP: { it: '∂perdita/∂ŷ', en: '∂loss/∂ŷ' },
  axisGradientZ: { it: '∂perdita/∂z', en: '∂loss/∂z' },
  barsProbability: { it: 'Probabilità p', en: 'Probability p' },
  barsGradient: { it: 'Gradiente ∂ℓ/∂z', en: 'Gradient ∂ℓ/∂z' },
  barClass: { it: 'z{k}', en: 'z{k}' },
  trueMark: { it: 'vera', en: 'true' },

  // Series names
  seriesMse: { it: 'MSE', en: 'MSE' },
  seriesMae: { it: 'MAE', en: 'MAE' },
  seriesBce: { it: 'BCE (entropia incrociata)', en: 'BCE (cross-entropy)' },
  seriesMseLogit: { it: 'MSE su σ(z)', en: 'MSE on σ(z)' },
  seriesBceLogit: { it: 'BCE su σ(z)', en: 'BCE on σ(z)' },
  legendHandle: { it: 'Valore attuale (trascinabile)', en: 'Current value (draggable)' },
  legendProb: { it: 'Probabilità della classe', en: 'Class probability' },
  legendTrueProb: { it: 'Probabilità della classe vera', en: 'True-class probability' },
  legendGradPos: { it: 'Gradiente positivo (da abbassare)', en: 'Positive gradient (push down)' },
  legendGradNeg: { it: 'Gradiente negativo (da alzare)', en: 'Negative gradient (push up)' },

  // Accessibility
  chartAria: {
    prediction: {
      it: 'Grafico delle tre perdite in funzione della predizione, con y = {y}. Predizione {p}: MSE {mse}, MAE {mae}, BCE {bce}.',
      en: 'Chart of the three losses as a function of the prediction, with y = {y}. Prediction {p}: MSE {mse}, MAE {mae}, BCE {bce}.',
    },
    classifier: {
      it: 'Grafico di MSE e BCE in funzione del logit z, con y = {y}. Logit {z}, probabilità {p}: MSE {mse}, BCE {bce}.',
      en: 'Chart of MSE and BCE as a function of the logit z, with y = {y}. Logit {z}, probability {p}: MSE {mse}, BCE {bce}.',
    },
    gradientPrediction: {
      it: 'Grafico delle derivate delle tre perdite rispetto alla predizione, con y = {y}. Predizione {p}: MSE {mse}, MAE {mae}, BCE {bce}.',
      en: 'Chart of the derivatives of the three losses with respect to the prediction, with y = {y}. Prediction {p}: MSE {mse}, MAE {mae}, BCE {bce}.',
    },
    gradientClassifier: {
      it: 'Grafico delle derivate di MSE e BCE rispetto al logit z, con y = {y}. Logit {z}: MSE {mse}, BCE {bce}.',
      en: 'Chart of the derivatives of MSE and BCE with respect to the logit z, with y = {y}. Logit {z}: MSE {mse}, BCE {bce}.',
    },
    multiclass: {
      it: 'Istogrammi a tre classi. Probabilità: {p}. Classe vera: {c}. Perdita {ce}. Gradiente rispetto ai logit: {g}.',
      en: 'Three-class bar charts. Probabilities: {p}. True class: {c}. Loss {ce}. Gradient with respect to the logits: {g}.',
    },
  },

  // Verdicts (data-testid="lab-status")
  situation: {
    good: {
      label: { it: 'Predizione corretta e sicura', en: 'Correct and confident' },
      hint: {
        it: 'Il modello assegna {q} alla risposta giusta: la perdita è bassa e c’è poco da correggere.',
        en: 'The model gives {q} to the right answer: the loss is low and there is little to correct.',
      },
    },
    unsure: {
      label: { it: 'Giusta, ma incerta', en: 'Right, but unsure' },
      hint: {
        it: 'La risposta giusta ha probabilità {q}: è la più probabile, ma senza margine.',
        en: 'The right answer has probability {q}: it is the most likely one, but with no margin.',
      },
    },
    wrong: {
      label: { it: 'Sbagliata', en: 'Wrong' },
      hint: {
        it: 'La risposta giusta ha solo probabilità {q}: la perdita è alta e il gradiente la spinge a salire.',
        en: 'The right answer gets only probability {q}: the loss is high and the gradient pushes it up.',
      },
    },
    confidentlyWrong: {
      label: { it: 'Sicura e sbagliata', en: 'Confident and wrong' },
      hint: {
        it: 'La risposta giusta ha probabilità {q}: l’errore peggiore. Una buona perdita deve reagire con forza.',
        en: 'The right answer has probability {q}: the worst kind of mistake. A good loss must react strongly.',
      },
    },
  } satisfies Record<Situation, { label: LangText; hint: LangText }>,
  classifierNote: {
    it: 'La pendenza della MSE è {ratio} di quella della BCE (circa {times}× più debole).',
    en: 'The MSE slope is {ratio} of the BCE one (about {times}× weaker).',
  },
  classifierNoteEqual: {
    it: 'Le due pendenze sono confrontabili.',
    en: 'The two slopes are comparable.',
  },

  // Legend
  howToRead: {
    prediction: {
      it: 'Ogni curva è la perdita di un singolo esempio al variare della predizione ŷ, con il valore vero y indicato sopra. Il punto sulla curva è la predizione attuale. “Perdita” mostra quanto costa l’errore; “Gradiente” mostra la pendenza della curva, cioè la spinta che riceverebbe ŷ. Se una curva esce dal grafico, la perdita (o la pendenza) è più grande di quanto si vede: è il caso della BCE vicino a 0 con y = 1.',
      en: 'Each curve is the loss of a single example as the prediction ŷ varies, with the true value y shown above. The dot on the curve is the current prediction. “Loss” shows how much the error costs; “Gradient” shows the slope of the curve, that is the push ŷ would receive. When a curve leaves the chart, the loss (or the slope) is larger than shown: this is the case for BCE near 0 with y = 1.',
    },
    classifier: {
      it: 'Sull’asse orizzontale c’è il logit z, il numero che il neurone calcola prima della sigmoide: ŷ = σ(z). Le curve sono la perdita (o la sua derivata rispetto a z) per MSE e BCE. Il gradiente rispetto a z è ciò che si propaga ai pesi: se è quasi zero mentre la perdita è alta, l’apprendimento è bloccato. Con y = 1, “sbagliare con sicurezza” significa z molto negativo, a sinistra.',
      en: 'The horizontal axis is the logit z, the number the neuron computes before the sigmoid: ŷ = σ(z). The curves are the loss (or its derivative with respect to z) for MSE and BCE. The gradient with respect to z is what flows on to the weights: if it is nearly zero while the loss is high, learning is stuck. With y = 1, “confidently wrong” means a very negative z, on the left.',
    },
    multiclass: {
      it: 'A sinistra le probabilità p = softmax(z): sommano sempre a 1, e la barra con il bordo marcato è la classe vera. A destra il gradiente della perdita rispetto ai logit, p − onehot: positivo (barra verso l’alto) dove il logit va abbassato, negativo dove va alzato. Le tre componenti sommano a zero.',
      en: 'On the left, the probabilities p = softmax(z): they always sum to 1, and the bar with the heavy outline is the true class. On the right, the gradient of the loss with respect to the logits, p − onehot: positive (bar going up) where the logit should be lowered, negative where it should be raised. The three components sum to zero.',
    },
  } satisfies Record<LossView, LangText>,
} as const;
