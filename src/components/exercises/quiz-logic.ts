export type OptionVerdict = 'correct-selected' | 'wrong-selected' | 'missed' | 'neutral';

export interface QuizGrade {
  correct: boolean;
  perOption: OptionVerdict[];
}

/** Grades a selection against the answer key; the quiz is correct only on an exact match. */
export function gradeQuiz(correct: boolean[], selected: number[]): QuizGrade {
  const chosen = new Set(selected);
  const perOption = correct.map<OptionVerdict>((isCorrect, index) => {
    const isSelected = chosen.has(index);
    if (isCorrect) return isSelected ? 'correct-selected' : 'missed';
    return isSelected ? 'wrong-selected' : 'neutral';
  });
  return { correct: perOption.every((v) => v === 'correct-selected' || v === 'neutral'), perOption };
}

/** Authoring problems of a quiz definition; an empty array means it is valid. */
export function validateQuiz(correct: boolean[], multiple: boolean): string[] {
  const problems: string[] = [];
  const correctCount = correct.filter(Boolean).length;
  if (correct.length < 2) problems.push('a quiz needs at least 2 options');
  if (correctCount < 1) problems.push('a quiz needs at least 1 correct option');
  if (!multiple && correctCount > 1) {
    problems.push(`a single-choice quiz must have exactly 1 correct option (found ${correctCount})`);
  }
  return problems;
}

// Any control character (tab, newline, backspace, ...) is almost surely an escaped TeX command.
const CONTROL_CHAR = /[\u0000-\u001F]/;

/**
 * Detects the classic authoring slip in `options={[...]}`, which are JS strings: `"\nabla"`, `"\theta"`,
 * `"\boldsymbol"` or `"\eta"` with a single backslash silently become a newline, tab or backspace
 * followed by plain letters. TeX needs `\` there. Returns one problem per offending text.
 */
export function validateQuizText(texts: readonly string[]): string[] {
  return texts
    .filter((text) => CONTROL_CHAR.test(text))
    .map(
      (text) =>
        `text contains a control character (a TeX command written with a single backslash in a JS string; use a double backslash): ${JSON.stringify(text.slice(0, 40))}`,
    );
}

/** 32-bit FNV-1a hash of a string, used to seed the deterministic option shuffle. */
function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Returns a copy of `items` in a pseudo-random order that depends only on `seed` (same seed, same
 * order: build-time rendering and hydration agree, and rebuilds are reproducible). Used so that the
 * correct answer of a quiz is not always in the same position.
 */
export function shuffleDeterministic<T>(items: readonly T[], seed: string): T[] {
  const result = [...items];
  let state = hashSeed(seed) || 1;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
