import { describe, expect, it } from 'vitest';
import {
  BETA_RANGE,
  CONVERGED_TV,
  DPO_STEPS,
  EXPONENTS,
  FIT,
  GRID_COUNT,
  GRID_N,
  PROBLEMS,
  RUNS,
  STRIP,
  centered,
  curvePoints,
  dpoPairLoss,
  envelopePoints,
  expectedDpoGradient,
  expectedDpoLoss,
  fitLoss,
  fitParts,
  flops,
  gridLogC,
  humanCount,
  implicitReward,
  kl,
  logSigmoid,
  lossAtCompute,
  maxLogN,
  optimalClosedForm,
  optimalNumeric,
  optimalPolicy,
  pairsOf,
  runDpo,
  scalingState,
  sigmoid,
  softmax,
  stripLoss,
  totalVariation,
} from './model';

describe('the Chinchilla fit', () => {
  it('uses the constants of Hoffmann et al. (2022), Approach 3', () => {
    expect(FIT).toEqual({ E: 1.69, A: 406.4, B: 410.7, alpha: 0.34, beta: 0.28 });
  });

  it('gives 1.937 for Chinchilla itself (70B parameters, 1.4T tokens)', () => {
    expect(fitLoss(70e9, 1.4e12)).toBeCloseTo(1.9366, 3);
    const parts = fitParts(70e9, 1.4e12);
    expect(parts.model).toBeCloseTo(0.0835, 3);
    expect(parts.data).toBeCloseTo(0.1632, 3);
    expect(parts.irreducible + parts.model + parts.data).toBeCloseTo(fitLoss(70e9, 1.4e12), 12);
  });

  it('puts Chinchilla below Gopher and GPT-3 (the fit evaluated at their published budgets)', () => {
    const loss = (id: string) => {
      const run = RUNS.find((r) => r.id === id)!;
      return fitLoss(run.N, run.D);
    };
    expect(loss('chinchilla')).toBeLessThan(loss('gopher'));
    expect(loss('gopher')).toBeCloseTo(1.9933, 3);
    expect(loss('gpt3')).toBeCloseTo(2.0023, 3);
  });

  it('computes C ≈ 6ND', () => {
    expect(flops(70e9, 1.4e12)).toBeCloseTo(5.88e23, -20);
    expect(flops(1, 1)).toBe(6);
  });

  it('has a flat optimum near Chinchilla: the numeric search agrees with the closed form', () => {
    for (const logC of [18, 20, 21.5, 23, 23.75, 25]) {
      const C = 10 ** logC;
      const closed = optimalClosedForm(C);
      const numeric = optimalNumeric(C);
      expect(Math.abs(Math.log10(numeric.N / closed.N))).toBeLessThan(1e-5);
      expect(Math.abs(numeric.loss - closed.loss)).toBeLessThan(1e-9);
      expect(numeric.N * numeric.D * 6).toBeCloseTo(C, -Math.floor(logC) + 8);
    }
  });

  it('has exponents a = β/(α+β) and b = α/(α+β), summing to 1', () => {
    expect(EXPONENTS.a).toBeCloseTo(0.4516, 4);
    expect(EXPONENTS.b).toBeCloseTo(0.5484, 4);
    expect(EXPONENTS.a + EXPONENTS.b).toBeCloseTo(1, 12);
    const n1 = optimalClosedForm(1e21).N;
    const n2 = optimalClosedForm(1e23).N;
    expect(Math.log10(n2 / n1) / 2).toBeCloseTo(EXPONENTS.a, 10);
  });

  it('gives the optimum the lab quotes at Chinchilla compute: about 32B parameters and 3T tokens (93 tokens per parameter)', () => {
    const best = optimalNumeric(5.88e23);
    expect(best.N / 1e9).toBeCloseTo(32.49, 1);
    expect(best.D / 1e12).toBeCloseTo(3.016, 2);
    expect(best.D / best.N).toBeCloseTo(92.8, 0);
    expect(best.loss).toBeCloseTo(1.93, 2);
  });

  it('falls as a power law with diminishing returns: the reducible loss roughly halves every 100× of compute', () => {
    const reducible = (C: number) => optimalClosedForm(C).loss - FIT.E;
    const ratio1 = reducible(1e22) / reducible(1e20);
    const ratio2 = reducible(1e24) / reducible(1e22);
    expect(ratio1).toBeCloseTo(0.493, 2);
    expect(ratio2).toBeCloseTo(0.493, 2);
    const drop1 = optimalClosedForm(1e18).loss - optimalClosedForm(1e20).loss;
    const drop2 = optimalClosedForm(1e20).loss - optimalClosedForm(1e22).loss;
    const drop3 = optimalClosedForm(1e22).loss - optimalClosedForm(1e24).loss;
    expect(drop1).toBeGreaterThan(drop2);
    expect(drop2).toBeGreaterThan(drop3);
  });

  it('never goes below the irreducible term E', () => {
    expect(fitLoss(1e15, 1e18)).toBeGreaterThan(FIT.E);
    expect(optimalClosedForm(1e30).loss).toBeGreaterThan(FIT.E);
  });

  it('builds curves on the shared grid, one point per budget from one token per parameter on', () => {
    expect(gridLogC(0)).toBe(18);
    expect(gridLogC(GRID_COUNT - 1)).toBe(25);
    for (const N of GRID_N) {
      const pts = curvePoints(N);
      expect(pts.length).toBeGreaterThan(0);
      for (const [x, y] of pts) {
        expect(Number.isFinite(y)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(Math.log10(6 * N * N) - 1e-9);
        expect(y).toBeCloseTo(lossAtCompute(10 ** x, N), 12);
      }
    }
    expect(envelopePoints()).toHaveLength(GRID_COUNT);
  });

  it('keeps the envelope below every curve', () => {
    const env = new Map(envelopePoints());
    for (const N of GRID_N) for (const [x, y] of curvePoints(N)) expect(y).toBeGreaterThanOrEqual(env.get(x)! - 1e-9);
  });

  it('limits the chosen N so that it sees at least one token per parameter', () => {
    expect(maxLogN(18)).toBeCloseTo((18 - Math.log10(6)) / 2, 12);
    expect(maxLogN(25)).toBe(12.1);
    const s = scalingState(18, 12);
    expect(s.D).toBeGreaterThanOrEqual(s.N * (1 - 1e-9));
  });

  it('classifies a choice as near the optimum, too large or too small', () => {
    expect(scalingState(23.75, 10.85).regime).toBe('near'); // Chinchilla at its own budget
    expect(scalingState(23.75, 11.45).regime).toBe('large'); // Gopher size, same budget
    expect(scalingState(22, 8).regime).toBe('small');
    const s = scalingState(22, 9.7);
    expect(s.excess).toBeGreaterThanOrEqual(0);
    expect(s.loss).toBeGreaterThanOrEqual(s.best.loss - 1e-12);
  });

  it('formats counts like 70B and 1.4T', () => {
    expect(humanCount(70e9)).toBe('70B');
    expect(humanCount(1.4e12)).toBe('1.4T');
    expect(humanCount(65.2e9)).toBe('65.2B');
    expect(humanCount(300e9)).toBe('300B');
    expect(humanCount(1e8)).toBe('100M');
    expect(humanCount(0)).toBe('—');
  });
});

describe('SFT loss masking', () => {
  it('counts 13 targets in pretraining and only the 6 answer tokens in SFT', () => {
    expect(stripLoss('all').counted).toBe(13);
    expect(stripLoss('answer').counted).toBe(6);
    expect(STRIP.filter((t) => t.answer)).toHaveLength(6);
  });

  it('gives mean losses of 0.958 and 0.225 nats', () => {
    expect(stripLoss('all').loss).toBeCloseTo(0.9585, 3);
    expect(stripLoss('answer').loss).toBeCloseTo(0.2254, 3);
  });
});

describe('preference tuning', () => {
  it('has a numerically stable log-sigmoid', () => {
    expect(logSigmoid(0)).toBeCloseTo(-Math.LN2, 12);
    expect(logSigmoid(1000)).toBe(-0);
    expect(logSigmoid(-1000)).toBeCloseTo(-1000, 9);
    expect(Number.isFinite(dpoPairLoss(0, -1e4, 0, 0, 1))).toBe(true);
    expect(dpoPairLoss(-1e4, 0, 0, 0, 1)).toBeCloseTo(1e4, 6);
  });

  it('gives ln 2 for a pair when the policy equals the reference and respects the winner', () => {
    expect(dpoPairLoss(-1, -2, -1, -2, 0.5)).toBeCloseTo(Math.LN2, 12);
    const better = dpoPairLoss(-0.5, -3, -1, -2, 0.5); // winner up, loser down
    const worse = dpoPairLoss(-3, -0.5, -1, -2, 0.5); // swapped
    expect(better).toBeLessThan(Math.LN2);
    expect(worse).toBeGreaterThan(Math.LN2);
  });

  it('normalizes the optimal policy and tends to π_ref as β grows', () => {
    const ref = softmax(PROBLEMS[0].answers.map((a) => a.ref));
    const rewards = PROBLEMS[0].answers.map((a) => a.reward);
    for (const beta of [0.1, 1, 10]) {
      const star = optimalPolicy(ref, rewards, beta);
      expect(star.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    }
    expect(totalVariation(optimalPolicy(ref, rewards, 1e6), ref)).toBeLessThan(1e-5);
    expect(optimalPolicy(ref, rewards, 0.1)[0]).toBeGreaterThan(0.999);
  });

  it('satisfies E_π[r] − β KL(π‖π_ref) = β log Z − β KL(π‖π*) for any π', () => {
    const problem = PROBLEMS[1];
    const beta = 0.7;
    const ref = softmax(problem.answers.map((a) => a.ref));
    const rewards = problem.answers.map((a) => a.reward);
    const star = optimalPolicy(ref, rewards, beta);
    const logZ = Math.log(ref.reduce((s, p, i) => s + p * Math.exp(rewards[i] / beta), 0));
    const pi = softmax([0.3, -0.2, 1.1, 0.4, -0.9]);
    const value = pi.reduce((s, p, i) => s + p * rewards[i], 0) - beta * kl(pi, ref);
    expect(value).toBeCloseTo(beta * logZ - beta * kl(pi, star), 12);
  });

  it('has an analytic gradient equal to the finite-difference one', () => {
    const problem = PROBLEMS[2];
    const refLogits = problem.answers.map((a) => a.ref);
    const rewards = problem.answers.map((a) => a.reward);
    const theta = [0.2, -0.4, 0.9, 0.1, -0.3];
    for (const beta of [0.3, 1.5]) {
      const g = expectedDpoGradient(theta, refLogits, rewards, beta);
      theta.forEach((_, i) => {
        const h = 1e-6;
        const plus = theta.slice();
        const minus = theta.slice();
        plus[i] += h;
        minus[i] -= h;
        const numeric = (expectedDpoLoss(plus, refLogits, rewards, beta) - expectedDpoLoss(minus, refLogits, rewards, beta)) / (2 * h);
        expect(g[i]).toBeCloseTo(numeric, 7);
      });
      expect(g.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 12);
    }
  });

  it('starts at ln 2 and at the reference policy', () => {
    const run = runDpo(PROBLEMS[0], 1);
    expect(run.steps).toHaveLength(DPO_STEPS + 1);
    expect(run.steps[0].loss).toBeCloseTo(Math.LN2, 12);
    expect(run.steps[0].klRef).toBeCloseTo(0, 12);
    expect(totalVariation(run.steps[0].pi, run.ref)).toBeCloseTo(0, 12);
  });

  it('lowers the loss and gets closer to π* at every step (small steps, convex problem)', () => {
    const run = runDpo(PROBLEMS[0], 1);
    for (let k = 1; k < run.steps.length; k++) {
      expect(run.steps[k].loss).toBeLessThanOrEqual(run.steps[k - 1].loss + 1e-12);
    }
    expect(run.steps[DPO_STEPS].klStar).toBeLessThan(run.steps[0].klStar / 100);
  });

  it('DPO converges to the RLHF optimum without a reward model, for every prompt and every β of the slider', () => {
    for (const problem of PROBLEMS) {
      for (const beta of [BETA_RANGE.min, 0.25, 0.5, 1, 2, BETA_RANGE.max]) {
        const run = runDpo(problem, beta);
        const last = run.steps[DPO_STEPS];
        expect(totalVariation(last.pi, run.star), `${problem.prompt.en} β=${beta}`).toBeLessThan(CONVERGED_TV);
        // the KL to the reference converges to the KL of π*
        expect(Math.abs(last.klRef - kl(run.star, run.ref))).toBeLessThan(0.02);
        // the implicit reward matches the true reward up to a constant
        const implicit = implicitReward(last.pi, run.ref, beta);
        const truth = centered(run.rewards);
        implicit.forEach((v, i) => expect(Math.abs(v - truth[i])).toBeLessThan(0.05 * Math.max(1, beta)));
      }
    }
  });

  it('reaches the optimal value of the objective: β log Z', () => {
    const run = runDpo(PROBLEMS[0], 1);
    const last = run.steps[DPO_STEPS];
    const value = last.expectedReward - 1 * last.klRef;
    expect(Math.abs(value - run.optimum)).toBeLessThan(0.01);
  });

  it('covers all unordered pairs', () => {
    expect(pairsOf(5)).toHaveLength(10);
    expect(sigmoid(0)).toBe(0.5);
  });
});
