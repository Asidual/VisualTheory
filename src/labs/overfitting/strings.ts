import type { Lang, LangText } from '../../i18n';
import type { Diagnosis } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  degree: { it: 'Capacità: grado d del polinomio', en: 'Capacity: polynomial degree d' },
  modelFormula: { it: 'Modello', en: 'Model' },
  controlsTitle: { it: 'Capacità del modello', en: 'Model capacity' },
  readoutTitle: { it: 'Valori al grado corrente', en: 'Values at the current degree' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  fitTitle: { it: 'Dati e polinomio adattato', en: 'Data and fitted polynomial' },
  errorsTitle: { it: 'Errore in funzione della capacità (scala logaritmica)', en: 'Error against capacity (log scale)' },
  biasTitle: { it: 'Bias², varianza ed errore atteso (scala logaritmica)', en: 'Bias², variance and expected error (log scale)' },
  viewErrors: { it: 'Errore train/val', en: 'Train/val error' },
  viewBias: { it: 'Bias e varianza', en: 'Bias and variance' },
  viewGroup: { it: 'Grafico sotto il modello', en: 'Chart below the model' },
  axisX: { it: 'grado d', en: 'degree d' },
  axisErr: { it: 'errore (MSE)', en: 'error (MSE)' },
  paramsVsPoints: { it: '{p} parametri per {n} punti di addestramento', en: '{p} parameters for {n} training points' },
  canInterpolate: {
    it: 'I parametri sono almeno quanti i punti: il polinomio può passare per tutti.',
    en: 'There are at least as many parameters as points: the polynomial can pass through all of them.',
  },
  clipped: {
    it: 'La curva esce dal grafico: tra i punti oscilla molto più di quanto si veda.',
    en: 'The curve leaves the chart: between the points it swings far more than you can see.',
  },
  previewHint: {
    it: 'Sposta il cursore del grado: con pochi dati, più capacità non vuol dire un modello migliore.',
    en: 'Move the degree slider: with little data, more capacity does not mean a better model.',
  },
  previewCaption: {
    it: 'grado {d} · errore di addestramento {train} · errore di validazione {val}',
    en: 'degree {d} · training error {train} · validation error {val}',
  },
  waiting: { it: 'In attesa dei dati…', en: 'Waiting for the data…' },
  fitAria: {
    it: 'Punti di addestramento (cerchi), punti di validazione (quadrati) e polinomio di grado {d}. Errore di addestramento {train}, errore di validazione {val}.',
    en: 'Training points (circles), validation points (squares) and the polynomial of degree {d}. Training error {train}, validation error {val}.',
  },
  fitAriaEmpty: {
    it: 'Grafico dei dati e del polinomio adattato: dati in caricamento.',
    en: 'Chart of the data and the fitted polynomial: data loading.',
  },
  errorsAria: {
    it: 'Errore di addestramento e di validazione in funzione del grado, in scala logaritmica. Grado corrente {d}, il migliore è {best}.',
    en: 'Training and validation error against the degree, on a logarithmic scale. Current degree {d}, the best is {best}.',
  },
  biasAria: {
    it: 'Bias al quadrato, varianza ed errore atteso in funzione del grado, in scala logaritmica. Grado corrente {d}.',
    en: 'Squared bias, variance and expected error against the degree, on a logarithmic scale. Current degree {d}.',
  },
  legendTrain: { it: 'Punti di addestramento', en: 'Training points' },
  legendVal: { it: 'Punti di validazione', en: 'Validation points' },
  legendFit: { it: 'Polinomio adattato', en: 'Fitted polynomial' },
  legendTrue: { it: 'Funzione vera (ignota al modello)', en: 'True function (unknown to the model)' },
  legendTrainErr: { it: 'Errore di addestramento', en: 'Training error' },
  legendValErr: { it: 'Errore di validazione', en: 'Validation error' },
  legendFloor: { it: 'Rumore irriducibile σ²', en: 'Irreducible noise σ²' },
  legendBest: { it: 'Grado con la validazione minima', en: 'Degree with the lowest validation error' },
  legendBias: { it: 'Bias²', en: 'Bias²' },
  legendVariance: { it: 'Varianza', en: 'Variance' },
  legendExpected: { it: 'Errore atteso σ² + bias² + varianza', en: 'Expected error σ² + bias² + variance' },
  howToReadErrors: {
    it: 'In alto: i punti sono i dati (cerchi pieni per l’addestramento, quadrati vuoti per la validazione, che il modello non vede mai durante l’adattamento); la linea tratteggiata è la funzione vera, la linea continua scura è il polinomio. In basso: l’errore medio quadratico in funzione del grado, in scala logaritmica. L’errore di addestramento non può che scendere; quello di validazione disegna una U. Il punto sulla curva arancione è il grado corrente, la linea verde tratteggiata il grado migliore, la linea grigia il rumore irriducibile σ²: nessun modello può stare stabilmente sotto di essa sui dati nuovi.',
    en: 'Top: the dots are the data (filled circles for training, hollow squares for validation, which the model never sees while fitting); the dashed line is the true function, the solid dark line is the polynomial. Bottom: the mean squared error against the degree, on a log scale. Training error can only go down; validation error draws a U. The dot on the orange curve is the current degree, the dashed green line the best degree, the grey line the irreducible noise σ²: no model can stay reliably below it on new data.',
  },
  howToReadBias: {
    it: 'In alto: il modello e i dati, come prima. In basso: la scomposizione dell’errore atteso su dati nuovi in tre parti: rumore irriducibile σ² (linea grigia), bias² (errore sistematico di un modello troppo semplice) e varianza (quanto cambia la curva se cambiano i punti di addestramento). La linea scura è la loro somma. Scala logaritmica: i valori di bias² sotto 10⁻⁴ sono disegnati a 10⁻⁴.',
    en: 'Top: the model and the data, as before. Bottom: the decomposition of the expected error on new data into three parts: irreducible noise σ² (grey line), bias² (the systematic error of a model that is too simple) and variance (how much the curve changes when the training points change). The dark line is their sum. Log scale: bias² values below 10⁻⁴ are drawn at 10⁻⁴.',
  },
  diagnosis: {
    underfit: {
      label: { it: 'Underfitting: modello troppo semplice', en: 'Underfitting: model too simple' },
      hint: {
        it: 'L’errore di validazione è {ratio} volte il minimo (grado migliore: {best}). La curva non ha abbastanza capacità per seguire l’andamento dei dati: serve un grado più alto.',
        en: 'The validation error is {ratio} times the minimum (best degree: {best}). The curve does not have enough capacity to follow the trend of the data: a higher degree is needed.',
      },
    },
    good: {
      label: { it: 'Buon adattamento', en: 'Good fit' },
      hint: {
        it: 'L’errore di validazione è entro il 15% del minimo (grado migliore: {best}): la capacità è adatta a questi dati.',
        en: 'The validation error is within 15% of the minimum (best degree: {best}): the capacity suits this data.',
      },
    },
    overfit: {
      label: { it: 'Overfitting: modello troppo flessibile', en: 'Overfitting: model too flexible' },
      hint: {
        it: 'L’errore di validazione è {ratio} volte il minimo (grado migliore: {best}) e {gap} volte quello di addestramento: la curva insegue il rumore dei punti.',
        en: 'The validation error is {ratio} times the minimum (best degree: {best}) and {gap} times the training error: the curve is chasing the noise of the points.',
      },
    },
  } satisfies Record<Diagnosis, { label: LangText; hint: LangText }>,
} as const;
