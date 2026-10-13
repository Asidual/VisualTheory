import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { Diagnosis } from './model';

/** Which chart sits under the fit: training/validation error, or the bias–variance decomposition. */
export type ChartView = 'errors' | 'bias';

export interface OvParams {
  degree: number;
  view: ChartView;
}

export interface OvPrompt extends GuidedPromptData<OvParams> {
  /** What the learner must see after "Try it"; checked against the precomputed data by scenarios.test.ts. */
  expect: {
    diagnosis: Diagnosis;
    /** The degree is the one with the lowest validation error. */
    isBest?: boolean;
    /** Which of bias² and variance is larger. */
    dominant?: 'bias' | 'variance';
    /** Bounds on validation error / training error. */
    minValOverTrain?: number;
    maxValOverTrain?: number;
    /** Upper bound on validation error / best validation error. */
    maxValOverBest?: number;
    /** Lower bound on the Euclidean norm of the coefficients. */
    minWeightNorm?: number;
  };
}

export type OvScenario = ScenarioData<OvParams, OvPrompt>;

export const scenarios: OvScenario[] = [
  {
    id: 'easy',
    title: { it: 'Tanti dati, poco rumore', en: 'Lots of data, little noise' },
    description: {
      it: '60 punti di addestramento e rumore basso (σ = 0.12). Quando i dati abbondano, anche un modello molto flessibile resta sotto controllo: cerca il grado oltre il quale la curva smette di migliorare.',
      en: '60 training points and little noise (σ = 0.12). When data are plentiful, even a very flexible model stays under control: look for the degree beyond which the curve stops improving.',
    },
    params: { degree: 4, view: 'errors' },
    prompts: [
      {
        text: { it: 'Porta il grado a 1: una semplice retta.', en: 'Set the degree to 1: a plain straight line.' },
        apply: { degree: 1 },
        explanation: {
          it: 'Una retta non può seguire la curva: l’errore di addestramento e quello di validazione restano entrambi intorno a 0.2, oltre 14 volte il rumore irriducibile (σ² ≈ 0.014). I due errori sono vicini: è underfitting, cioè bias alto. Altri dati non lo risolverebbero, serve un modello più flessibile.',
          en: 'A line cannot follow the curve: training and validation error both stay around 0.2, more than 14 times the irreducible noise (σ² ≈ 0.014). The two errors are close to each other: this is underfitting, i.e. high bias. More data would not fix it; the model needs more flexibility.',
        },
        expect: { diagnosis: 'underfit', maxValOverTrain: 1.2 },
      },
      {
        text: {
          it: 'Porta il grado a 15: 16 parametri per 60 punti. Il modello impazzisce?',
          en: 'Set the degree to 15: 16 parameters for 60 points. Does the model go wild?',
        },
        apply: { degree: 15 },
        explanation: {
          it: 'Non troppo: con 60 punti i dati schiacciano le oscillazioni inutili e l’errore di validazione sale solo del 7% circa rispetto al minimo. Ma guarda ‖θ‖ nel pannello: da circa 10 (grado 8) a oltre 6000. Molti dati permettono molta capacità, però i coefficienti diventano enormi e fragili: poca fiducia fuori dall’intervallo dei dati.',
          en: 'Not much: with 60 points the data squash the useless wiggles and the validation error rises by only about 7% over its minimum. But look at ‖θ‖ in the panel: from about 10 (degree 8) to more than 6000. Lots of data allow lots of capacity, yet the coefficients become huge and fragile: little trust outside the range of the data.',
        },
        expect: { diagnosis: 'good', maxValOverBest: 1.1, minWeightNorm: 6000 },
      },
      {
        text: {
          it: 'Passa alla vista bias–varianza e porta il grado a 2.',
          en: 'Switch to the bias–variance view and set the degree to 2.',
        },
        apply: { degree: 2, view: 'bias' },
        explanation: {
          it: 'A grado 2 il bias² (0.067) è circa 100 volte la varianza (0.0007): l’errore è quasi tutto sistematico, il modello è troppo rigido. Salendo di grado il bias² crolla (0.004 a grado 3) mentre la varianza cresce lentamente: è il compromesso bias–varianza.',
          en: 'At degree 2 the bias² (0.067) is about 100 times the variance (0.0007): the error is almost entirely systematic, the model is too rigid. As the degree grows the bias² collapses (0.004 at degree 3) while the variance grows slowly: this is the bias–variance trade-off.',
        },
        expect: { diagnosis: 'underfit', dominant: 'bias' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Dati medi, rumore medio', en: 'Moderate data, moderate noise' },
    description: {
      it: '28 punti di addestramento e rumore medio (σ = 0.25). Qui la forma a U si vede bene: l’errore di validazione scende, tocca un minimo e poi risale mentre quello di addestramento continua a calare.',
      en: '28 training points and moderate noise (σ = 0.25). The U shape is easy to see here: validation error falls, reaches a minimum and rises again while training error keeps going down.',
    },
    params: { degree: 3, view: 'errors' },
    prompts: [
      {
        text: { it: 'Porta il grado a 5.', en: 'Set the degree to 5.' },
        apply: { degree: 5 },
        explanation: {
          it: 'È il minimo dell’errore di validazione (0.0675), a un soffio dal rumore irriducibile σ² = 0.0625: con questi dati meglio di così non si può fare. Oltre il grado 5 l’errore di addestramento continua a scendere, ma quello di validazione no.',
          en: 'This is the minimum of the validation error (0.0675), a whisker above the irreducible noise σ² = 0.0625: with this data you cannot do better. Beyond degree 5 the training error keeps falling, but the validation error does not.',
        },
        expect: { diagnosis: 'good', isBest: true },
      },
      {
        text: { it: 'Porta il grado a 10.', en: 'Set the degree to 10.' },
        apply: { degree: 10 },
        explanation: {
          it: 'L’errore di addestramento scende (0.051) ma quello di validazione sale a 0.11: più del doppio del primo e circa 1.6 volte il minimo. Il polinomio ha cominciato a inseguire il rumore dei 28 punti: è overfitting. Guarda come la curva si piega per toccare i punti isolati.',
          en: 'Training error goes down (0.051) but validation error climbs to 0.11: more than twice the former and about 1.6 times the minimum. The polynomial has started chasing the noise of the 28 points: this is overfitting. Watch how the curve bends to touch isolated points.',
        },
        expect: { diagnosis: 'overfit', minValOverTrain: 2, maxValOverTrain: 2.4 },
      },
      {
        text: {
          it: 'Porta il grado a 15 e guarda la vista bias–varianza.',
          en: 'Set the degree to 15 and look at the bias–variance view.',
        },
        apply: { degree: 15, view: 'bias' },
        explanation: {
          it: 'Il bias² è praticamente zero: il modello potrebbe rappresentare la funzione vera. A dominare è la varianza (0.14, più del doppio del rumore irriducibile): cambiando i 28 punti di addestramento la curva cambierebbe moltissimo. L’overfitting è un problema di varianza.',
          en: 'The bias² is practically zero: the model could represent the true function. The variance dominates (0.14, more than twice the irreducible noise): with a different set of 28 training points the curve would change a lot. Overfitting is a variance problem.',
        },
        expect: { diagnosis: 'overfit', dominant: 'variance' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Pochi dati rumorosi', en: 'Few noisy points' },
    description: {
      it: '18 punti di addestramento e rumore alto (σ = 0.4). Con 16 parametri per 18 punti il polinomio di grado 15 può quasi passare per tutti i punti: guarda cosa fa tra un punto e l’altro.',
      en: '18 training points and high noise (σ = 0.4). With 16 parameters for 18 points the degree-15 polynomial can almost pass through every point: watch what it does between the points.',
    },
    params: { degree: 3, view: 'errors' },
    prompts: [
      {
        text: { it: 'Porta il grado a 15: 16 parametri per 18 punti.', en: 'Set the degree to 15: 16 parameters for 18 points.' },
        apply: { degree: 15 },
        explanation: {
          it: 'L’errore di addestramento è quasi nullo (0.004: la curva passa praticamente per tutti i punti) ma quello di validazione supera 100, oltre 10 000 volte più grande. Tra i punti il polinomio oscilla violentemente ed esce dal grafico. È l’overfitting nella sua forma estrema: ha memorizzato il rumore.',
          en: 'Training error is almost zero (0.004: the curve goes through practically every point) but validation error exceeds 100, more than 10,000 times larger. Between the points the polynomial oscillates wildly and leaves the chart. This is overfitting in its extreme form: it has memorized the noise.',
        },
        expect: { diagnosis: 'overfit', minValOverTrain: 10000 },
      },
      {
        text: { it: 'Basta un grado in più: porta il grado a 4.', en: 'One more degree is enough: set the degree to 4.' },
        apply: { degree: 4 },
        explanation: {
          it: 'Con soli 18 punti rumorosi anche un grado in più peggiora la validazione (da 0.164 a 0.207, +26%) mentre l’addestramento migliora (da 0.158 a 0.127). Quando i dati sono pochi e rumorosi il modello migliore è il più semplice che basta: qui il grado 3.',
          en: 'With only 18 noisy points even one extra degree hurts validation (from 0.164 to 0.207, +26%) while training improves (from 0.158 to 0.127). When data are few and noisy the best model is the simplest one that suffices: here, degree 3.',
        },
        expect: { diagnosis: 'overfit', maxValOverBest: 1.3 },
      },
      {
        text: {
          it: 'Porta il grado a 13 e passa alla vista bias–varianza.',
          en: 'Set the degree to 13 and switch to the bias–variance view.',
        },
        apply: { degree: 13, view: 'bias' },
        explanation: {
          it: 'A grado 13 la varianza (circa 1.5) è quasi dieci volte il rumore irriducibile (0.16) e il bias² è nullo: l’errore atteso è tutto varianza. Con pochi punti il risultato dipende troppo dalla particolare realizzazione del rumore.',
          en: 'At degree 13 the variance (about 1.5) is almost ten times the irreducible noise (0.16) and the bias² is nil: the expected error is all variance. With few points the result depends too much on the particular noise realization.',
        },
        expect: { diagnosis: 'overfit', dominant: 'variance' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): OvScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
