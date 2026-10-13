import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lessonMetaSchema, modulesFileSchema } from '../../src/content/schemas';
import { checkExercises, checkNutshell, checkQuizEscapes, checkTheory, codeExerciseFiles, rawImports } from '../../src/lib/content-rules';
import { langs } from '../../src/i18n';
import { contentRoot, listLessonDirs, readYaml } from '../helpers/content-fs';
import { runExercise } from '../helpers/python-driver';

const parts = ['theory', 'exercises', 'nutshell'] as const;
const lessonDirs = listLessonDirs();

function loadModules(area: string) {
  return modulesFileSchema.parse(readYaml(join(contentRoot, area, 'modules.yaml')));
}

describe('lesson folders (baseline)', () => {
  it('only exist in areas that have a modules.yaml', () => {
    for (const { area } of lessonDirs) {
      expect(existsSync(join(contentRoot, area, 'modules.yaml')), area).toBe(true);
    }
  });

  it('are listed as unique area/slug pairs', () => {
    const keys = lessonDirs.map((l) => `${l.area}/${l.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe.each(lessonDirs)('lesson $area/$slug', ({ area, slug, dir }) => {
  const metaPath = join(dir, 'meta.yaml');
  const modules = loadModules(area);
  const curriculumSlugs = new Set(modules.modules.flatMap((m) => m.lessons.map((l) => l.slug)));

  it('has a valid meta.yaml', () => {
    expect(existsSync(metaPath)).toBe(true);
    const result = lessonMetaSchema.safeParse(readYaml(metaPath));
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues, null, 2)).toBe(true);
  });

  it('has a slug equal to its folder name and listed in modules.yaml', () => {
    const meta = lessonMetaSchema.parse(readYaml(metaPath));
    expect(meta.slug).toBe(slug);
    expect(curriculumSlugs.has(slug), `${slug} missing from ${area}/modules.yaml`).toBe(true);
  });

  it('has prerequisites that exist in the curriculum and are not the lesson itself', () => {
    const meta = lessonMetaSchema.parse(readYaml(metaPath));
    expect(new Set(meta.prerequisites).size).toBe(meta.prerequisites.length);
    for (const prerequisite of meta.prerequisites) {
      expect(prerequisite).not.toBe(slug);
      expect(curriculumSlugs.has(prerequisite), `unknown prerequisite ${prerequisite}`).toBe(true);
    }
  });

  it('has theory headings that pair up by position in both languages (language switch keeps the section)', () => {
    const depths = (lang: string) => {
      let fenced = false;
      const result: number[] = [];
      for (const line of readFileSync(join(dir, `${lang}.theory.mdx`), 'utf-8').split(/\r?\n/)) {
        if (/^(```|~~~)/.test(line)) fenced = !fenced;
        const heading = !fenced && line.match(/^(#{2,3})[ \t]+\S/);
        if (heading) result.push(heading[1].length);
      }
      return result;
    };
    expect(depths('en')).toEqual(depths('it'));
  });

  describe.each(langs)('%s', (lang) => {
    const files = parts.map((part) => join(dir, `${lang}.${part}.mdx`));

    it('has nutshell, theory and exercises MDX files', () => {
      for (const file of files) expect(existsSync(file), file).toBe(true);
    });

    it('has a theory that follows the content rules', () => {
      expect(checkTheory(readFileSync(files[0], 'utf-8'), lang)).toEqual([]);
    });

    it('opens with a simple nutshell: plain explanation + one everyday <Example>, no formulas', () => {
      expect(checkNutshell(readFileSync(files[2], 'utf-8'))).toEqual([]);
    });

    it('has exercises that follow the content rules', () => {
      expect(checkExercises(readFileSync(files[1], 'utf-8'))).toEqual([]);
    });

    it('writes TeX in <Quiz> option strings with double backslashes', () => {
      expect(checkQuizEscapes(readFileSync(files[1], 'utf-8'))).toEqual([]);
    });

    it('imports only ?raw files that exist', () => {
      for (const file of files) {
        for (const imported of rawImports(readFileSync(file, 'utf-8'))) {
          const target = resolve(dirname(file), imported);
          expect(existsSync(target), `${file} imports missing ${imported}`).toBe(true);
        }
      }
    });
  });

  // Every <CodeExercise> must ship tests, and its reference solution must pass them while the starter does not.
  describe.each(langs)('%s code exercises', (lang) => {
    const file = join(dir, `${lang}.exercises.mdx`);
    const read = (importPath: string) => readFileSync(resolve(dirname(file), importPath), 'utf-8');
    const { files, problems } = existsSync(file) ? codeExerciseFiles(readFileSync(file, 'utf-8')) : { files: [], problems: [] };

    it('pass starter, solution and tests as ?raw imports', () => {
      expect(problems).toEqual([]);
      expect(files.length).toBeGreaterThanOrEqual(1);
    });

    it.each(files.map((f, i) => ({ ...f, n: i + 1 })))('exercise #$n: tests are localized and separate solution from starter', (exercise) => {
      const tests = read(exercise.tests);
      expect(tests, 'tests must define test_* functions').toMatch(/^def test_\w+\(/m);

      const solved = runExercise(read(exercise.solution), tests);
      expect(solved.error, JSON.stringify(solved.error)).toBeNull();
      expect(solved.status).toBe('ok');
      expect(solved.tests.length).toBeGreaterThanOrEqual(1);
      for (const test of solved.tests) {
        expect(test.passed, `${test.name}: ${test.message}`).toBe(true);
        expect(test.doc, `${test.name} needs "it:" and "en:" docstring lines`).toMatch(/^\s*it:[^]*^\s*en:/m);
      }

      const started = runExercise(read(exercise.starter), tests);
      const starterPasses = started.status === 'ok' && started.tests.length > 0 && started.tests.every((t) => t.passed);
      expect(starterPasses, 'the starter must not already pass every test').toBe(false);
      // Assertion messages are shown to the learner: they need both languages (Python errors are exempt).
      for (const test of started.tests.filter((t) => !t.passed && !/^\w*(Error|Exception)\b/.test(t.message))) {
        expect(test.message, `${test.name}: message needs "it:" and "en:" lines`).toMatch(/^it:[^]*^en:/m);
      }
    });
  });

});
