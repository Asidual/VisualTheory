import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { LangText } from '../../i18n';
import { LAMBDA_RANGE, type DatasetSpec, type Penalty } from './model';

export { LAMBDA_RANGE };

export interface RegParams {
  penalty: Penalty;
  /** Regularization strength λ, on the slider's log scale between 0.001 and 10. */
  lambda: number;
  /** Elastic-net mix α (1 = lasso, 0 = ridge); used only when `penalty` is 'elastic'. */
  mix: number;
}

export const MIX_RANGE = { min: 0.05, max: 0.95, step: 0.05 } as const;

export interface PromptExpect {
  /** Weights of the 2-feature model that are exactly zero. */
  zeros: number;
  /** Coefficients of the 8-feature model that are exactly zero (same penalty and λ). */
  zerosPath?: number;
  /** (θ₁, θ₂) quoted in the explanation, to two decimals. */
  theta?: readonly [number, number];
}

export interface RegPrompt extends GuidedPromptData<RegParams> {
  /** What running the prompt must produce; checked by scenarios.test.ts. */
  expect: PromptExpect;
}

/** One legend row for the coefficient-path chart: a colour class and what the curve is. */
export interface PathLegendItem {
  cls: 'c0' | 'c1' | 'c2' | 'c3' | 'noise';
  label: LangText;
}

export interface RegScenario extends ScenarioData<RegParams, RegPrompt> {
  /** The 2-feature model behind the contour chart. */
  narrow: DatasetSpec;
  /** The 8-feature model behind the coefficient-path chart. */
  wide: DatasetSpec;
  pathLegend: PathLegendItem[];
}

/** Colour class and dash index of every feature of the 8-feature model (computed from its spec). */
export function featureStyles(spec: DatasetSpec): { cls: PathLegendItem['cls']; dash: number }[] {
  const colours: PathLegendItem['cls'][] = ['c0', 'c1', 'c2', 'c3'];
  const seen = new Map<string, number>();
  let next = 0;
  return spec.groups.map((group, j) => {
    if (group < 0 && spec.beta[j] === 0) return { cls: 'noise' as const, dash: 0 };
    const key = group >= 0 ? `g${group}` : `f${j}`;
    if (!seen.has(key)) seen.set(key, next++);
    const index = seen.get(key) as number;
    const dash = group >= 0 ? spec.groups.slice(0, j).filter((g) => g === group).length : 0;
    return { cls: colours[index % colours.length], dash };
  });
}

const noGroups = [-1, -1, -1, -1, -1, -1, -1, -1];

export const scenarios: RegScenario[] = [
  {
    id: 'easy',
    title: { it: 'Il cerchio che stringe', en: 'The circle that squeezes' },
    description: {
      it: 'Due feature indipendenti: le curve di livello della loss sono quasi cerchi. Con la penalità L2 il minimizzatore scivola dritto verso l’origine: i pesi si riducono, ma nessuno diventa esattamente zero.',
      en: 'Two independent features: the loss contours are nearly circles. With the L2 penalty the minimizer slides straight toward the origin: the weights shrink, but none becomes exactly zero.',
    },
    params: { penalty: 'l2', lambda: 0.5, mix: 0.5 },
    narrow: { id: 'easy-2', seed: 4, n: 40, groups: [-1, -1], rho: 0, beta: [1.8, 1.1], sigma: 1 },
    wide: { id: 'easy-8', seed: 3, n: 60, groups: noGroups, rho: 0, beta: [3, -2, 1.5, 0, 0, 0, 0, 0], sigma: 1.5 },
    pathLegend: [
      { cls: 'c0', label: { it: 'x₁ · θ₁ vero = 3', en: 'x₁ · true θ₁ = 3' } },
      { cls: 'c1', label: { it: 'x₂ · θ₂ vero = −2', en: 'x₂ · true θ₂ = −2' } },
      { cls: 'c2', label: { it: 'x₃ · θ₃ vero = 1.5', en: 'x₃ · true θ₃ = 1.5' } },
      { cls: 'noise', label: { it: 'x₄ … x₈ · nessun effetto (θ vero = 0)', en: 'x₄ … x₈ · no effect (true θ = 0)' } },
    ],
    prompts: [
      {
        text: { it: 'Con L2, porta λ a 2.', en: 'With L2, set λ to 2.' },
        apply: { penalty: 'l2', lambda: 2 },
        explanation: {
          it: 'Entrambi i pesi si riducono nella stessa proporzione, circa 1/(1 + λ) = 1/3: da (1.95, 1.10) a (0.65, 0.37). Il minimizzatore percorre quasi una retta verso l’origine e nessun peso è esattamente zero.',
          en: 'Both weights shrink by the same proportion, about 1/(1 + λ) = 1/3: from (1.95, 1.10) to (0.65, 0.37). The minimizer travels almost along a straight line toward the origin and no weight is exactly zero.',
        },
        expect: { zeros: 0, zerosPath: 0, theta: [0.65, 0.37] },
      },
      {
        text: { it: 'Passa a L1 con λ = 1.', en: 'Switch to L1 with λ = 1.' },
        apply: { penalty: 'l1', lambda: 1 },
        explanation: {
          it: 'L1 toglie a ogni peso circa la stessa quantità (λ = 1), non la stessa proporzione: il peso grande scende da 1.95 a 0.96, quello piccolo da 1.10 a 0.11, quasi sparito. Con L2 e λ = 1 sarebbero (0.98, 0.55).',
          en: 'L1 takes away roughly the same amount (λ = 1) from every weight, not the same proportion: the large weight goes from 1.95 to 0.96, the small one from 1.10 to 0.11, almost gone. With L2 and λ = 1 they would be (0.98, 0.55).',
        },
        expect: { zeros: 0, zerosPath: 5, theta: [0.96, 0.11] },
      },
      {
        text: { it: 'Riporta λ al minimo (0.001).', en: 'Bring λ back to its minimum (0.001).' },
        apply: { penalty: 'l2', lambda: 0.001 },
        explanation: {
          it: 'Con λ quasi zero la penalità non conta: il minimizzatore coincide, a meno di un centesimo, con il minimo della sola loss (la stella, in (1.95, 1.10)): il lab mostra (1.94, 1.1). Da qui, aumentando λ, parte il percorso di regolarizzazione.',
          en: 'With λ near zero the penalty does not matter: the minimizer coincides, to within a hundredth, with the minimum of the loss alone (the star, at (1.95, 1.10)): the lab shows (1.94, 1.1). From here, increasing λ starts the regularization path.',
        },
        expect: { zeros: 0, zerosPath: 0, theta: [1.94, 1.1] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'L’angolo del rombo', en: 'The corner of the diamond' },
    description: {
      it: 'Un peso grande e uno piccolo. Con L1 il vincolo è un rombo con gli spigoli sugli assi: l’ellisse della loss lo tocca in uno spigolo e un peso diventa esattamente zero (sparsità). A destra, i coefficienti inutili del modello a 8 feature si spengono uno dopo l’altro.',
      en: 'One large weight and one small one. With L1 the constraint is a diamond with its corners on the axes: the loss ellipse touches it at a corner and one weight becomes exactly zero (sparsity). On the right, the useless coefficients of the 8-feature model switch off one after another.',
    },
    params: { penalty: 'l1', lambda: 0.2, mix: 0.5 },
    narrow: { id: 'medium-2', seed: 27, n: 40, groups: [0, 0], rho: 0.45, beta: [2, 0.4], sigma: 1 },
    wide: { id: 'medium-8', seed: 3, n: 60, groups: noGroups, rho: 0, beta: [3, -1.5, 0.8, 0.4, 0, 0, 0, 0], sigma: 1.5 },
    pathLegend: [
      { cls: 'c0', label: { it: 'x₁ · θ₁ vero = 3', en: 'x₁ · true θ₁ = 3' } },
      { cls: 'c1', label: { it: 'x₂ · θ₂ vero = −1.5', en: 'x₂ · true θ₂ = −1.5' } },
      { cls: 'c2', label: { it: 'x₃ · θ₃ vero = 0.8', en: 'x₃ · true θ₃ = 0.8' } },
      { cls: 'c3', label: { it: 'x₄ · θ₄ vero = 0.4', en: 'x₄ · true θ₄ = 0.4' } },
      { cls: 'noise', label: { it: 'x₅ … x₈ · nessun effetto (θ vero = 0)', en: 'x₅ … x₈ · no effect (true θ = 0)' } },
    ],
    prompts: [
      {
        text: { it: 'Con L1, alza λ a 0.8.', en: 'With L1, raise λ to 0.8.' },
        apply: { penalty: 'l1', lambda: 0.8 },
        explanation: {
          it: 'Il minimizzatore è finito su uno spigolo del rombo, sull’asse di θ₁: θ₂ vale esattamente 0 e θ₁ resta 1.56. Nel modello a 8 feature a questo λ ne sono già spente 5.',
          en: 'The minimizer has landed on a corner of the diamond, on the θ₁ axis: θ₂ is exactly 0 and θ₁ stays at 1.56. In the 8-feature model 5 coefficients are already off at this λ.',
        },
        expect: { zeros: 1, zerosPath: 5, theta: [1.56, 0] },
      },
      {
        text: { it: 'Con lo stesso λ = 0.8, passa a L2.', en: 'With the same λ = 0.8, switch to L2.' },
        apply: { penalty: 'l2', lambda: 0.8 },
        explanation: {
          it: 'Il vincolo è un cerchio, senza spigoli: θ₂ si riduce da 0.57 a 0.45 ma non arriva a zero (θ₁ scende a 1.25). Nel modello a 8 feature nessun coefficiente è spento: tutti sono piccoli, ma diversi da zero.',
          en: 'The constraint is a circle, with no corners: θ₂ shrinks from 0.57 to 0.45 but does not reach zero (θ₁ drops to 1.25). In the 8-feature model no coefficient is off: they are all small, but nonzero.',
        },
        expect: { zeros: 0, zerosPath: 0, theta: [1.25, 0.45] },
      },
      {
        text: { it: 'Con L1, porta λ a 4.', en: 'With L1, set λ to 4.' },
        apply: { penalty: 'l1', lambda: 4 },
        explanation: {
          it: 'Il rombo è diventato un punto: entrambi i pesi sono zero e il modello predice sempre la media dei dati. Troppa regolarizzazione è sottoadattamento (underfitting).',
          en: 'The diamond has shrunk to a point: both weights are zero and the model always predicts the mean of the data. Too much regularization is underfitting.',
        },
        expect: { zeros: 2, zerosPath: 8, theta: [0, 0] },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Due feature gemelle', en: 'Two twin features' },
    description: {
      it: 'Due feature quasi identiche (correlazione 0.96): la valle della loss è una lunga ellisse e i pesi sono instabili (il vero valore è (1, 1)). Il lasso ne tiene una e butta l’altra; la ridge si divide il peso tra le due.',
      en: 'Two almost identical features (correlation 0.96): the loss valley is a long ellipse and the weights are unstable (the true value is (1, 1)). The lasso keeps one and drops the other; ridge splits the weight between them.',
    },
    params: { penalty: 'l1', lambda: 0.5, mix: 0.5 },
    narrow: { id: 'hard-2', seed: 6, n: 40, groups: [0, 0], rho: 0.95, beta: [1, 1], sigma: 1 },
    wide: {
      id: 'hard-8',
      seed: 3,
      n: 60,
      groups: [0, 0, 1, 1, 2, 2, -1, -1],
      rho: 0.95,
      beta: [1.2, 1.2, -1, -1, 0.8, 0.8, 0, 0],
      sigma: 1.5,
    },
    pathLegend: [
      { cls: 'c0', label: { it: 'x₁, x₂ · gemelle, θ vero = 1.2 ciascuna', en: 'x₁, x₂ · twins, true θ = 1.2 each' } },
      { cls: 'c1', label: { it: 'x₃, x₄ · gemelle, θ vero = −1 ciascuna', en: 'x₃, x₄ · twins, true θ = −1 each' } },
      { cls: 'c2', label: { it: 'x₅, x₆ · gemelle, θ vero = 0.8 ciascuna', en: 'x₅, x₆ · twins, true θ = 0.8 each' } },
      { cls: 'noise', label: { it: 'x₇, x₈ · nessun effetto (θ vero = 0)', en: 'x₇, x₈ · no effect (true θ = 0)' } },
    ],
    prompts: [
      {
        text: { it: 'Con L1, lascia λ = 0.5 e guarda i due pesi.', en: 'With L1, keep λ = 0.5 and look at the two weights.' },
        apply: { penalty: 'l1', lambda: 0.5 },
        explanation: {
          it: 'Il lasso azzera θ₁ e carica quasi tutto su θ₂ = 1.50. Il minimizzatore sta sullo spigolo del rombo sull’asse θ₂: delle due gemelle ne sceglie una.',
          en: 'The lasso zeroes θ₁ and loads almost everything onto θ₂ = 1.50. The minimizer sits on the corner of the diamond on the θ₂ axis: of the two twins it picks one.',
        },
        expect: { zeros: 1, zerosPath: 3, theta: [0, 1.5] },
      },
      {
        text: { it: 'Passa a L2 (λ = 0.5).', en: 'Switch to L2 (λ = 0.5).' },
        apply: { penalty: 'l2', lambda: 0.5 },
        explanation: {
          it: 'La ridge divide il peso: θ ≈ (0.70, 0.89), molto più vicino a quello vero (1, 1) di quanto lo sia il minimo senza penalità, (−0.19, 2.19). Nel modello a 8 feature le due curve di ogni coppia di gemelle restano molto più vicine che con il lasso.',
          en: 'Ridge splits the weight: θ ≈ (0.70, 0.89), much closer to the true (1, 1) than the unpenalized minimum, (−0.19, 2.19). In the 8-feature model the two curves of each twin pair stay much closer than with the lasso.',
        },
        expect: { zeros: 0, zerosPath: 0, theta: [0.7, 0.89] },
      },
      {
        text: { it: 'Prova la rete elastica (L1 + L2 con mix 0.5, λ = 0.5).', en: 'Try the elastic net (L1 + L2 with mix 0.5, λ = 0.5).' },
        apply: { penalty: 'elastic', lambda: 0.5, mix: 0.5 },
        explanation: {
          it: 'La parte L2 impedisce di buttare via una gemella: θ ≈ (0.59, 0.95), nessuno dei due pesi è zero. La rete elastica tende a tenere insieme le feature correlate ed è ancora capace di spegnere quelle inutili (x₇, x₈).',
          en: 'The L2 part stops one twin from being thrown away: θ ≈ (0.59, 0.95), neither weight is zero. The elastic net tends to keep correlated features together and can still switch off the useless ones (x₇, x₈).',
        },
        expect: { zeros: 0, zerosPath: 2, theta: [0.59, 0.95] },
      },
      {
        text: { it: 'Riporta λ al minimo (0.001), con L2.', en: 'Bring λ back to its minimum (0.001), with L2.' },
        apply: { penalty: 'l2', lambda: 0.001 },
        explanation: {
          it: 'Con una penalità quasi nulla il minimo è (−0.17, 2.16): con feature quasi uguali i dati non distinguono quale gemella conti, e il rumore sposta il peso da una all’altra. È la fragilità che la regolarizzazione cura.',
          en: 'With an almost-zero penalty the minimum is (−0.17, 2.16): with nearly equal features the data cannot tell which twin matters, and noise moves the weight from one to the other. This is the fragility that regularization cures.',
        },
        expect: { zeros: 0, zerosPath: 0, theta: [-0.17, 2.16] },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): RegScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
