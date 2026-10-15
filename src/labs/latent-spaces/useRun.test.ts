import { describe, expect, it } from 'vitest';
import { LatentJob, TSNE_ITERATIONS, makeRoll } from './model';
import { ITERATIONS_PER_FRAME, runFrame } from './useRun';

const data = makeRoll(0.05);
type FrameOptions = Parameters<typeof runFrame>[1];
const base: FrameOptions = { wantTsne: true, playing: true, speed: 2, reducedMotion: false };

/** Runs frames until the driver stops asking for more; returns what happened. */
function drive(job: LatentJob, options: FrameOptions, budgetMs = 5, maxFrames = 20_000) {
  let frames = 0;
  let published = 0;
  let ended = 0;
  let maxStep = 0;
  while (frames < maxFrames) {
    const before = job.iteration;
    const result = runFrame(job, options, budgetMs);
    frames++;
    maxStep = Math.max(maxStep, job.iteration - before);
    if (result.publish) published++;
    if (result.ended) ended++;
    if (!result.next) break;
  }
  return { frames, published, ended, maxStep };
}

describe('runFrame (the animation driver, one frame at a time)', () => {
  it('does the PCA part first and, when t-SNE is not wanted, stops there without touching the affinities', () => {
    const job = new LatentJob(data, { perplexity: 30 });
    const result = drive(job, { ...base, wantTsne: false });
    expect(job.basePending).toBe(false);
    expect(job.pca).not.toBeNull();
    expect(job.phase).toBe('affinities');
    expect(job.iteration).toBe(0);
    expect(result.ended).toBe(0);
  });

  it('plays t-SNE to the last iteration, never more than the iterations of a frame at once, and reports the end once', () => {
    const job = new LatentJob(data, { perplexity: 30 });
    const result = drive(job, base);
    expect(job.iteration).toBe(TSNE_ITERATIONS);
    expect(job.done).toBe(true);
    expect(result.ended).toBe(1);
    expect(result.maxStep).toBeLessThanOrEqual(ITERATIONS_PER_FRAME[2]);
    expect(result.published).toBeGreaterThan(50); // the map is published while it moves: that is the animation
  });

  it('faster speeds take fewer frames', () => {
    // with a huge time budget only the iterations per frame limit a frame, so the count does not depend on the machine
    const frames = (speed: 1 | 2 | 4) => drive(new LatentJob(data, { perplexity: 30, iterations: 60 }), { ...base, speed }, 1e9).frames;
    const [slow, medium, fast] = [frames(1), frames(2), frames(4)];
    expect(slow).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(fast);
    // 60 iterations at 2, 5 and 12 per frame, plus the frame that does the PCA part and the one that sees the end
    expect(slow).toBe(1 + 30);
    expect(medium).toBe(1 + 12);
    expect(fast).toBe(1 + 5);
  });

  it('paused: the PCA part still runs but t-SNE does not move', () => {
    const job = new LatentJob(data, { perplexity: 30 });
    const result = drive(job, { ...base, playing: false });
    expect(job.basePending).toBe(false);
    expect(job.iteration).toBe(0);
    expect(result.ended).toBe(0);
  });

  it('reduced motion: runs to the end without publishing a single intermediate state', () => {
    const job = new LatentJob(data, { perplexity: 30 }).runPca();
    let published = 0;
    let frames = 0;
    let last = { next: true, publish: false, ended: false };
    while (last.next && frames++ < 20_000) {
      last = runFrame(job, { ...base, reducedMotion: true }, 5);
      if (last.publish) published++;
    }
    expect(job.done).toBe(true);
    expect(frames).toBeGreaterThan(1);
    expect(published).toBe(1); // only the final state
    expect(last.ended).toBe(true);
  });

  it('a finished job is idle', () => {
    const job = new LatentJob(data, { perplexity: 30, iterations: 20 }).runToEnd();
    expect(runFrame(job, base)).toEqual({ next: false, publish: true, ended: false });
  });
});
