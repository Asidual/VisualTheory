/** Which sentence the status badge shows, for the gradient view and for the landscape view. Pure, no React. */
import { CHANCE_LOSS, type SliceStats } from './landscape';
import type { Regime, Result, View } from './model';

export type BadgeKind = 'converged' | 'slow' | 'diverged';
/** Two ratios r count as "similar" when they differ by less than this factor. */
export const SIMILAR_WITHIN = 2;

export type GradientHint = 'identical' | 'skipsRescue' | 'skipsHelp' |'branchTooStrong' | 'similar' | 'plainOnly' | 'residualOnly' | 'generic';
export type LandscapeHint = 'stuck' | 'wider' | 'similar' | 'narrower';

const badgeOf = (regimes: readonly Regime[]): BadgeKind =>
  regimes.includes('exploding') ? 'diverged' : regimes.includes('vanishing') ? 'slow' : 'converged';

/** The worst regime among the networks that are drawn decides the colour of the badge. */
export function diagnoseGradient(result: Result, show: View): { hint: GradientHint; badge: BadgeKind; regimes: Regime[] } {
  const { plain, residual } = result;
  if (show === 'plain') return { hint: 'plainOnly', badge: badgeOf([plain.regime]), regimes: [plain.regime] };
  if (show === 'residual') return { hint: 'residualOnly', badge: badgeOf([residual.regime]), regimes: [residual.regime] };
  const regimes = [plain.regime, residual.regime];
  const badge = badgeOf(regimes);
  if (result.blocks === 0) return { hint: 'identical', badge, regimes };
  if (residual.regime === 'exploding') return { hint: 'branchTooStrong', badge, regimes };
  if (plain.regime === 'vanishing' && residual.regime === 'balanced') return { hint: 'skipsRescue', badge, regimes };
  if (plain.regime === 'balanced' && residual.regime === 'balanced') {
    const gap = residual.ratio / plain.ratio;
    if (gap > SIMILAR_WITHIN) return { hint: 'skipsHelp', badge, regimes };
    if (gap < 1 / SIMILAR_WITHIN) return { hint: 'generic', badge, regimes };
    return { hint: 'similar', badge, regimes };
  }
  return { hint: 'generic', badge, regimes };
}

/** Difference in "good region" share (as a fraction of the slice) that counts as a clearly wider valley. */
export const WIDER_BY = 0.25;
/** Distance from ln 2 under which a loss counts as "chance level". */
export const CHANCE_TOLERANCE = 0.01;

export function diagnoseLandscape(plain: SliceStats, residual: SliceStats): { hint: LandscapeHint; badge: BadgeKind } {
  if (Math.abs(plain.center - CHANCE_LOSS) < CHANCE_TOLERANCE && plain.goodShare < 0.01) return { hint: 'stuck', badge: 'slow' };
  if (residual.goodShare - plain.goodShare >= WIDER_BY) return { hint: 'wider', badge: 'converged' };
  if (plain.goodShare - residual.goodShare >= WIDER_BY) return { hint: 'narrower', badge: 'slow' };
  return { hint: 'similar', badge: 'converged' };
}
