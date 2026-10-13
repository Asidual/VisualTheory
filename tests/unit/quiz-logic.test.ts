import { describe, expect, it } from 'vitest';
import { gradeQuiz, shuffleDeterministic, validateQuiz, validateQuizText } from '../../src/components/exercises/quiz-logic';

describe('gradeQuiz', () => {
  it('accepts the single correct choice', () => {
    const r = gradeQuiz([false, true, false], [1]);
    expect(r.correct).toBe(true);
    expect(r.perOption).toEqual(['neutral', 'correct-selected', 'neutral']);
  });

  it('rejects a wrong single choice and shows the missed answer', () => {
    const r = gradeQuiz([false, true, false], [0]);
    expect(r.correct).toBe(false);
    expect(r.perOption).toEqual(['wrong-selected', 'missed', 'neutral']);
  });

  it('flags a missed option in a multiple-answer quiz', () => {
    const r = gradeQuiz([true, true, false], [0]);
    expect(r.correct).toBe(false);
    expect(r.perOption).toEqual(['correct-selected', 'missed', 'neutral']);
  });

  it('requires exactly the set of correct options', () => {
    expect(gradeQuiz([true, false, true], [0, 2]).correct).toBe(true);
    expect(gradeQuiz([true, false, true], [0, 1, 2]).correct).toBe(false);
  });

  it('is incorrect with nothing selected', () => {
    const r = gradeQuiz([true, false], []);
    expect(r.correct).toBe(false);
    expect(r.perOption).toEqual(['missed', 'neutral']);
  });

  it('ignores duplicate and out-of-range indices', () => {
    expect(gradeQuiz([true, false], [0, 0, 7]).correct).toBe(true);
  });
});

describe('validateQuiz', () => {
  it('accepts a well-formed single-choice quiz', () => {
    expect(validateQuiz([true, false], false)).toEqual([]);
  });

  it('requires at least 2 options', () => {
    expect(validateQuiz([true], false).length).toBeGreaterThan(0);
    expect(validateQuiz([], true).length).toBeGreaterThan(0);
  });

  it('requires at least one correct option', () => {
    expect(validateQuiz([false, false], true).length).toBeGreaterThan(0);
  });

  it('requires exactly one correct option when not multiple', () => {
    expect(validateQuiz([true, true, false], false).length).toBeGreaterThan(0);
    expect(validateQuiz([true, true, false], true)).toEqual([]);
  });
});

describe('validateQuizText', () => {
  it('accepts TeX written with double backslashes (a single backslash in the evaluated string)', () => {
    expect(validateQuizText([String.raw`Il passo $\eta\nabla f$ e $\boldsymbol{\theta}$`, 'plain'])).toEqual([]);
  });

  it('flags a single-backslash TeX command, which JS turns into a control character', () => {
    // "\theta" -> TAB + "heta"; "\nabla" -> newline + "abla"; "\boldsymbol" -> backspace + "oldsymbol"; "\frac" -> form feed.
    for (const text of ['$\theta$', '$\nabla f$', '$\boldsymbol{x}$', '$\frac{1}{2}$']) {
      expect(validateQuizText([text]), JSON.stringify(text)).toHaveLength(1);
    }
  });
});

describe('shuffleDeterministic', () => {
  const items = ['a', 'b', 'c', 'd'];

  it('is a permutation and does not mutate the input', () => {
    const out = shuffleDeterministic(items, 'q');
    expect([...out].sort()).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd']);
  });

  it('is deterministic for the same seed', () => {
    expect(shuffleDeterministic(items, 'same')).toEqual(shuffleDeterministic(items, 'same'));
  });

  it('spreads the first element over several positions across seeds', () => {
    const positions = new Set<number>();
    for (let i = 0; i < 40; i++) positions.add(shuffleDeterministic(items, `question ${i}`).indexOf('a'));
    expect(positions.size).toBe(4);
  });
});
