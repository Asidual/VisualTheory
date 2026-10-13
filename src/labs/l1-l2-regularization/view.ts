import type { ScenarioId } from '../types';
import {
  countZeros,
  dataLoss,
  lossLevelCurve,
  makeDataset,
  mixOf,
  olsSolution,
  penaltyBall,
  penaltyShape,
  regularizationPath,
  solve,
  type Dataset,
  type PathResult,
  type Penalty,
  type Point,
  type Vec,
} from './model';
import { getScenario, type RegParams } from './scenarios';

/** What the lab shows for one setting of the controls. */
export interface View {
  /** Minimizer of the regularized objective for the 2-feature model. */
  theta: [number, number];
  /** Minimizer of the loss alone (the star). */
  ols: [number, number];
  /** Data loss ℒ at `theta`. */
  loss: number;
  /** Penalty term λ·R(θ) at `theta`. */
  penaltyValue: number;
  /** Weights that are exactly zero. */
  zeros: number;
  /** Zero coefficients of the 8-feature model with the same penalty and λ. */
  zerosWide: number;
  /** Boundary of the constraint region {R(θ) = R(θ*)}: the circle, the diamond or the elastic-net shape. */
  ball: Point[];
  /** Level curve of ℒ through θ*: touches the ball at θ*. */
  level: Point[];
}

const datasets = new Map<string, Dataset>();
function datasetFor(spec: Parameters<typeof makeDataset>[0]): Dataset {
  let found = datasets.get(spec.id);
  if (!found) {
    found = makeDataset(spec);
    datasets.set(spec.id, found);
  }
  return found;
}

export function narrowData(id: ScenarioId): Dataset {
  return datasetFor(getScenario(id).narrow);
}

export function wideData(id: ScenarioId): Dataset {
  return datasetFor(getScenario(id).wide);
}

const paths = new Map<string, PathResult>();
function memoPath(key: string, data: Dataset, penalty: Penalty, mix: number): PathResult {
  let found = paths.get(key);
  if (!found) {
    found = regularizationPath(data, penalty, mix);
    paths.set(key, found);
  }
  return found;
}

/** Path of the 8-feature model (memoised per scenario, penalty and mix). */
export function widePath(id: ScenarioId, penalty: Penalty, mix: number): PathResult {
  return memoPath(`wide|${id}|${penalty}|${penalty === 'elastic' ? mix : 0}`, wideData(id), penalty, mix);
}

/** Path of the 2-feature model as a polyline in the (θ₁, θ₂) plane, from λ = 0.001 (far from the origin) to λ = 10. */
export function narrowTrail(id: ScenarioId, penalty: Penalty, mix: number): Point[] {
  const result = memoPath(`narrow|${id}|${penalty}|${penalty === 'elastic' ? mix : 0}`, narrowData(id), penalty, mix);
  return result.thetas.map((t) => [t[0], t[1]] as const);
}

export function computeView(id: ScenarioId, params: RegParams): View {
  const data = narrowData(id);
  const alpha = mixOf(params.penalty, params.mix);
  const theta = solve(data, params.penalty, params.lambda, params.mix) as Vec;
  const wide = wideData(id);
  const thetaWide = solve(wide, params.penalty, params.lambda, params.mix);
  const t = penaltyShape(theta, alpha);
  return {
    theta: [theta[0], theta[1]],
    ols: olsSolution(data) as [number, number],
    loss: dataLoss(data, theta),
    penaltyValue: params.lambda * t,
    zeros: countZeros(theta),
    zerosWide: countZeros(thetaWide),
    ball: penaltyBall(alpha, t),
    level: lossLevelCurve(data, theta),
  };
}

/** Half-width of the square (θ₁, θ₂) window: wide enough for the least-squares solution and a margin. */
export function domainHalfWidth(id: ScenarioId): number {
  const ols = olsSolution(narrowData(id));
  const m = Math.max(Math.abs(ols[0]), Math.abs(ols[1]));
  return Math.max(1, Math.ceil(m * 1.3 * 2) / 2);
}
