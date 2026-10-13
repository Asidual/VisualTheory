import { describe, expect, it } from 'vitest';
import {
  checkExercises,
  checkNutshell,
  checkQuizEscapes,
  codeExerciseFiles,
  checkTheory,
  exerciseGroups,
  exerciseMinimums,
  nutshellWords,
  rawImports,
  requiredTheorySections,
} from '../../src/lib/content-rules';

const theoryIt = `
## Intuizione
Testo.
<Callout type="notation">$\\eta$</Callout>

## Formalizzazione
Formula.

## Derivazione
Passi.

## Quando le cose vanno storte
Extra section between the required ones is fine.
<Callout type="mistake">Errore</Callout>

## Riepilogo
Fine.
`;

const theoryEn = theoryIt
  .replace('Intuizione', 'Intuition')
  .replace('Formalizzazione', 'Formalization')
  .replace('Derivazione', 'Derivation')
  .replace('Riepilogo', 'Summary');

const quiz = '<Quiz question="q" options={[{ text: "a", correct: true, explanation: "e" }, { text: "b", explanation: "e" }]} />';
const pen = '<PenPaper>Statement<Solution>steps</Solution></PenPaper>';
const code = '<CodeExercise title="t" starter={starter} solution={solution} tests={tests}>Statement</CodeExercise>';

function exercises(opts: { quizzes?: number; pens?: string[]; codes?: number; groups?: boolean; order?: 'ok' | 'swapped' } = {}) {
  const { quizzes = 3, pens = [pen, pen], codes = 1, groups = true, order = 'ok' } = opts;
  const conceptual = Array(quizzes).fill(quiz).join('\n');
  const penBlock = pens.join('\n');
  const codeBlock = Array(codes).fill(code).join('\n');
  const wrap = (kind: string, body: string) => (groups ? `<ExerciseGroup kind="${kind}">\n${body}\n</ExerciseGroup>` : body);
  const sections =
    order === 'ok'
      ? [wrap('conceptual', conceptual), wrap('pen-paper', penBlock), wrap('code', codeBlock)]
      : [wrap('pen-paper', penBlock), wrap('conceptual', conceptual), wrap('code', codeBlock)];
  return `import starter from './code/gd.starter.py?raw';\n\n${sections.join('\n\n')}\n`;
}

describe('constants', () => {
  it('match the contract', () => {
    expect(requiredTheorySections.it).toEqual(['Intuizione', 'Formalizzazione', 'Derivazione', 'Riepilogo']);
    expect(requiredTheorySections.en).toEqual(['Intuition', 'Formalization', 'Derivation', 'Summary']);
    expect(exerciseMinimums).toEqual({ Quiz: 3, PenPaper: 2, CodeExercise: 1 });
    expect([...exerciseGroups]).toEqual(['conceptual', 'pen-paper', 'code']);
  });
});

describe('checkTheory', () => {
  it('accepts a complete Italian theory', () => {
    expect(checkTheory(theoryIt, 'it')).toEqual([]);
  });

  it('accepts a complete English theory', () => {
    expect(checkTheory(theoryEn, 'en')).toEqual([]);
  });

  it('flags a missing section', () => {
    const problems = checkTheory(theoryIt.replace('## Derivazione', '### Derivazione'), 'it');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('Derivazione');
  });

  it('flags sections in the wrong order', () => {
    const swapped = theoryIt.replace('## Formalizzazione', '## @@').replace('## Intuizione', '## Formalizzazione').replace('## @@', '## Intuizione');
    const problems = checkTheory(swapped, 'it');
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.join(' ')).toMatch(/order/i);
  });

  it('flags a missing notation callout', () => {
    const problems = checkTheory(theoryIt.replace('type="notation"', 'type="insight"'), 'it');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('notation');
  });

  it('flags a missing mistake callout', () => {
    const problems = checkTheory(theoryIt.replace('type="mistake"', 'type="insight"'), 'it');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('mistake');
  });

  it('checks the section names of the requested language', () => {
    expect(checkTheory(theoryIt, 'en').length).toBeGreaterThan(0);
  });

  it('ignores headings inside fenced code blocks', () => {
    const src = theoryIt.replace('## Derivazione', '```md\n## Derivazione\n```');
    expect(checkTheory(src, 'it')).toHaveLength(1);
  });

  it('accepts single-quoted callout types and extra attributes', () => {
    const src = theoryIt.replace('<Callout type="notation">', "<Callout title='x' type='notation'>");
    expect(checkTheory(src, 'it')).toEqual([]);
  });
});

describe('checkNutshell', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `parola${i}`).join(' ');
  const valid = `${words(40)}\n\n<Example>\n${words(40)}\n</Example>\n`;

  it('accepts a plain explanation followed by one example', () => {
    expect(checkNutshell(valid)).toEqual([]);
  });

  it('rejects formulas, headings and other components', () => {
    expect(checkNutshell(`${valid}\nCon $\eta$.`).join()).toMatch(/formulas/);
    expect(checkNutshell(`## Titolo\n${valid}`).join()).toMatch(/headings/);
    expect(checkNutshell(`${valid}\n<Callout type="insight">x</Callout>`).join()).toMatch(/Only <Example>/);
  });

  it('needs exactly one example, after the explanation', () => {
    expect(checkNutshell(words(80)).join()).toMatch(/exactly one <Example>: found 0/);
    expect(checkNutshell(`${valid}<Example>altro</Example>`).join()).toMatch(/found 2/);
    expect(checkNutshell(`<Example>\n${words(80)}\n</Example>`).join()).toMatch(/open with the plain explanation/);
  });

  it('keeps the block short', () => {
    expect(checkNutshell(`${words(10)}\n<Example>${words(10)}</Example>`).join()).toMatch(/words: found 20/);
    const long = `${words(nutshellWords.max)}\n<Example>${words(5)}</Example>`;
    expect(checkNutshell(long).join()).toMatch(/words: found/);
  });

  it('ignores markdown inside fenced code', () => {
    expect(checkNutshell(`${valid}\n\`\`\`\n## not a heading $x$\n\`\`\`\n`)).toEqual([]);
  });
});

describe('checkExercises', () => {
  it('accepts a complete exercise file', () => {
    expect(checkExercises(exercises())).toEqual([]);
  });

  it('accepts more than the minimums', () => {
    expect(checkExercises(exercises({ quizzes: 5, pens: [pen, pen, pen], codes: 2 }))).toEqual([]);
  });

  it('flags too few quizzes', () => {
    const problems = checkExercises(exercises({ quizzes: 2 }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('Quiz');
  });

  it('flags too few pen-and-paper exercises', () => {
    const problems = checkExercises(exercises({ pens: [pen] }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('PenPaper');
  });

  it('flags too few code exercises', () => {
    const problems = checkExercises(exercises({ codes: 0 }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('CodeExercise');
  });

  it('flags a PenPaper without Solution', () => {
    const problems = checkExercises(exercises({ pens: [pen, '<PenPaper>No solution</PenPaper>'] }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('Solution');
  });

  it('flags a PenPaper without Solution even when another one has two', () => {
    const two = '<PenPaper>A<Solution>1</Solution><Solution>2</Solution></PenPaper>';
    const problems = checkExercises(exercises({ pens: [two, '<PenPaper>none</PenPaper>'] }));
    expect(problems.join(' ')).toContain('Solution');
  });

  it('flags missing exercise groups', () => {
    const problems = checkExercises(exercises({ groups: false }));
    expect(problems.length).toBeGreaterThanOrEqual(1);
    expect(problems.join(' ')).toContain('ExerciseGroup');
  });

  it('flags exercise groups in the wrong order', () => {
    const problems = checkExercises(exercises({ order: 'swapped' }));
    expect(problems.join(' ')).toMatch(/order/i);
  });

  it('does not count components named like a prefix of another', () => {
    const src = exercises({ quizzes: 2 }) + '<QuizIsland />';
    expect(checkExercises(src).join(' ')).toContain('Quiz');
  });

  it('ignores components inside fenced code blocks', () => {
    const src = exercises({ quizzes: 2 }) + '\n```mdx\n' + quiz + '\n```\n';
    expect(checkExercises(src).join(' ')).toContain('Quiz');
  });
});

describe('rawImports', () => {
  it('returns relative ?raw imports without the suffix', () => {
    const src = `
import starter from './code/gd.starter.py?raw';
import solution from "./code/gd.solution.py?raw"
import tests from '../shared/t.py?raw';
`;
    expect(rawImports(src)).toEqual(['./code/gd.starter.py', './code/gd.solution.py', '../shared/t.py']);
  });

  it('ignores non-raw and non-relative imports', () => {
    const src = `
import Foo from './Foo.astro';
import x from 'pkg/file.py?raw';
import y from '/abs/file.py?raw';
`;
    expect(rawImports(src)).toEqual([]);
  });

  it('returns an empty list when there are no imports', () => {
    expect(rawImports('## Hello')).toEqual([]);
  });
});

describe('codeExerciseFiles', () => {
  const imports = [
    "import starter from './code/a.starter.py?raw';",
    "import solution from './code/a.solution.py?raw';",
    "import tests from './code/a.tests.py?raw';",
  ].join('\n');

  it('resolves starter, solution and tests to their ?raw import paths', () => {
    const r = codeExerciseFiles(`${imports}\n${code}`);
    expect(r.problems).toEqual([]);
    expect(r.files).toEqual([{ starter: './code/a.starter.py', solution: './code/a.solution.py', tests: './code/a.tests.py' }]);
  });

  it('reports a missing tests prop (undefined would reach the Python worker)', () => {
    const r = codeExerciseFiles(`${imports}\n<CodeExercise title="t" starter={starter} solution={solution}>S</CodeExercise>`);
    expect(r.files).toEqual([]);
    expect(r.problems.join(' ')).toContain('tests=');
  });

  it('reports a prop that is not a ?raw import', () => {
    const r = codeExerciseFiles(`${imports}\n<CodeExercise starter={starter} solution={solution} tests={other}>S</CodeExercise>`);
    expect(r.problems.join(' ')).toContain('tests=');
  });

  it('ignores examples inside code fences', () => {
    const fenced = ['```mdx', code, '```'].join('\n');
    expect(codeExerciseFiles(`${imports}\n${fenced}`)).toEqual({ files: [], problems: [] });
  });
});

describe('checkQuizEscapes', () => {
  // `text` is the MDX source of an option string, exactly as an author would type it.
  const quizWith = (text: string) => `<Quiz question="q" options={[{ text: "${text}", correct: true, explanation: "e" }]} />`;

  it('accepts TeX written with double backslashes', () => {
    expect(checkQuizEscapes(quizWith(String.raw`$\\eta$ and $\\nabla f$ and $\\boldsymbol{x}$`))).toEqual([]);
    expect(checkQuizEscapes(quizWith(String.raw`\\\\theta`))).toEqual([]);
  });

  it('flags single-backslash commands that JS turns into control characters', () => {
    for (const cmd of ['theta', 'nabla', 'boldsymbol', 'frac', 'rho', 'beta', 'vec']) {
      expect(checkQuizEscapes(quizWith(`$\\${cmd}$`)), cmd).toHaveLength(1);
    }
    expect(checkQuizEscapes(quizWith(String.raw`\\\nabla`))).toHaveLength(1);
  });

  it('does not look at JSX attribute strings or code fences', () => {
    expect(checkQuizEscapes(String.raw`<Quiz question="$\nabla$" options={[{ text: "a" }]} />`)).toEqual([]);
    expect(checkQuizEscapes(['```', quizWith(String.raw`$\theta$`), '```'].join('\n'))).toEqual([]);
  });
});
