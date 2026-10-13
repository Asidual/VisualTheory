import type { Lang } from '../i18n';

export const requiredTheorySections: Record<Lang, string[]> = {
  it: ['Intuizione', 'Formalizzazione', 'Derivazione', 'Riepilogo'],
  en: ['Intuition', 'Formalization', 'Derivation', 'Summary'],
};

export const exerciseMinimums = { Quiz: 3, PenPaper: 2, CodeExercise: 1 } as const;

export const exerciseGroups = ['conceptual', 'pen-paper', 'code'] as const;

/** Removes fenced code blocks so that examples inside them are not mistaken for real content. */
function stripFences(src: string): string {
  return src.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '');
}

function countComponent(src: string, name: string): number {
  return (src.match(new RegExp(`<${name}(?![\\w.])`, 'g')) ?? []).length;
}

function hasCallout(src: string, type: string): boolean {
  return new RegExp(`<Callout\\b[^>]*\\btype=(["'])${type}\\1`).test(src);
}

/** Checks the required `##` sections (in order) and the notation and mistake callouts of a theory file. */
export function checkTheory(src: string, lang: Lang): string[] {
  const body = stripFences(src);
  const problems: string[] = [];

  const headings = [...body.matchAll(/^##[ \t]+(.+?)[ \t]*$/gm)].map((m) => m[1]);
  const required = requiredTheorySections[lang];
  const positions = required.map((section) => headings.indexOf(section));

  for (const [i, section] of required.entries()) {
    if (positions[i] === -1) problems.push(`Missing section "## ${section}"`);
  }
  const found = positions.filter((p) => p !== -1);
  if (found.some((p, i) => i > 0 && p < found[i - 1])) {
    problems.push(`Sections out of order: expected ${required.map((s) => `"${s}"`).join(' → ')}`);
  }

  for (const type of ['notation', 'mistake']) {
    if (!hasCallout(body, type)) problems.push(`Missing <Callout type="${type}">`);
  }
  return problems;
}

/** Word limits of the "In a nutshell" block that opens every lesson (explanation + example together). */
export const nutshellWords = { min: 60, max: 220 } as const;

/**
 * The "In a nutshell" block comes before any introduction: what the lesson is about in plain words,
 * plus one `<Example>` from everyday life. No headings, no formulas (no `$`), no other components.
 */
export function checkNutshell(src: string): string[] {
  const body = stripFences(src);
  const problems: string[] = [];

  if (/^#{1,6}[ \t]/m.test(body)) problems.push('No headings in the nutshell: it is a single short block');
  if (body.includes('$')) problems.push('No formulas in the nutshell: explain with words and small numbers');

  const examples = countComponent(body, 'Example');
  if (examples !== 1) problems.push(`The nutshell needs exactly one <Example>: found ${examples}`);
  const intro = body.slice(0, Math.max(0, body.search(/<Example(?![\w.])/))).replace(/^import .*$/gm, '').trim();
  if (examples === 1 && intro === '') {
    problems.push('The nutshell must open with the plain explanation, before the <Example>');
  }

  const others = [...body.matchAll(/<([A-Z][\w.]*)/g)].map((m) => m[1]).filter((name) => name !== 'Example');
  if (others.length > 0) problems.push(`Only <Example> is allowed in the nutshell: found <${others[0]}>`);

  const words = body
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  if (words < nutshellWords.min || words > nutshellWords.max) {
    problems.push(`The nutshell should be ${nutshellWords.min}-${nutshellWords.max} words: found ${words}`);
  }
  return problems;
}

/** Checks exercise minimums, a Solution in every PenPaper, and the three ExerciseGroups in order. */
export function checkExercises(src: string): string[] {
  const body = stripFences(src);
  const problems: string[] = [];

  for (const [name, min] of Object.entries(exerciseMinimums)) {
    const count = countComponent(body, name);
    if (count < min) problems.push(`Too few <${name}>: found ${count}, need at least ${min}`);
  }

  const penBlocks = body.match(/<PenPaper(?![\w.])[\s\S]*?<\/PenPaper>/g) ?? [];
  const withoutSolution = penBlocks.filter((block) => countComponent(block, 'Solution') === 0).length;
  if (withoutSolution > 0 || countComponent(body, 'Solution') < countComponent(body, 'PenPaper')) {
    problems.push('Every <PenPaper> needs a <Solution>');
  }

  const kinds = [...body.matchAll(/<ExerciseGroup\b[^>]*\bkind=(["'])([\w-]+)\1/g)].map((m) => m[2]);
  const missing = exerciseGroups.filter((kind) => !kinds.includes(kind));
  if (missing.length > 0) {
    problems.push(`Missing <ExerciseGroup kind="..."> for: ${missing.join(', ')}`);
  } else {
    const order = kinds.filter((k): k is (typeof exerciseGroups)[number] => (exerciseGroups as readonly string[]).includes(k));
    const indices = order.map((k) => exerciseGroups.indexOf(k));
    if (indices.some((p, i) => i > 0 && p < indices[i - 1])) {
      problems.push(`ExerciseGroups out of order: expected ${exerciseGroups.join(' → ')}`);
    }
  }
  return problems;
}

/**
 * `options={[...]}` hold JS string literals, where `"\theta"` or `"\nabla"` silently become a tab or newline
 * (TeX needs `\\theta`). Reports the escapes `\t \n \b \f \r \v` written with an odd number of backslashes.
 * (JSX attribute strings such as `question="..."` keep backslashes literally and are not affected.)
 */
export function checkQuizEscapes(src: string): string[] {
  const body = stripFences(src);
  const problems: string[] = [];
  for (const block of body.matchAll(/options=\{\[[\s\S]*?\]\}/g)) {
    for (const bad of block[0].matchAll(/(?<!\\)(?:\\\\)*\\[tnbfrv]\w*/g)) {
      problems.push(`Single backslash in a <Quiz> option string: "${bad[0].trim()}" (write a double backslash for TeX)`);
    }
  }
  return problems;
}

export const codeExerciseProps = ['starter', 'solution', 'tests'] as const;
export type CodeExerciseFiles = Record<(typeof codeExerciseProps)[number], string>;

/**
 * The `?raw` files behind every `<CodeExercise starter={..} solution={..} tests={..}>`, as import paths
 * relative to the MDX file. A missing prop, or one that is not a `?raw` import, is reported in `problems`
 * (an undefined `tests` would reach the Python worker).
 */
export function codeExerciseFiles(src: string): { files: CodeExerciseFiles[]; problems: string[] } {
  const body = stripFences(src);
  const imports = new Map<string, string>();
  for (const m of body.matchAll(/import\s+([\w$]+)\s+from\s+(["'])(\.{1,2}\/[^"']+?)\?raw\2/g)) imports.set(m[1], m[3]);

  const files: CodeExerciseFiles[] = [];
  const problems: string[] = [];
  for (const [index, tag] of (body.match(/<CodeExercise(?![\w.])[^>]*>/g) ?? []).entries()) {
    const entry: Partial<CodeExerciseFiles> = {};
    for (const prop of codeExerciseProps) {
      const identifier = tag.match(new RegExp(`\\b${prop}=\\{([\\w$]+)\\}`))?.[1];
      const path = identifier ? imports.get(identifier) : undefined;
      if (path) entry[prop] = path;
      else problems.push(`<CodeExercise> #${index + 1}: ${prop}={...} must be an identifier imported with ?raw`);
    }
    if (codeExerciseProps.every((prop) => entry[prop])) files.push(entry as CodeExerciseFiles);
  }
  return { files, problems };
}

/** Relative paths imported with `?raw` (the suffix is removed). */
export function rawImports(src: string): string[] {
  const pattern = /import\s+[\w$]+\s+from\s+(["'])(\.{1,2}\/[^"']+?)\?raw\1/g;
  return [...src.matchAll(pattern)].map((m) => m[2]);
}
