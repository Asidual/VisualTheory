import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../../..');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('KaTeX stays out of the shared lab chunk', () => {
  it('labs and lab-kit components use lab-kit/tex instead of importing katex', () => {
    const offenders = [...sources(join(root, 'src/labs')), ...sources(join(root, 'src/components'))]
      .filter((file) => !file.endsWith(join('lab-kit', 'tex.tsx')))
      .filter((file) => /^\s*import\s+(?!type\b)[^;]*from\s+['"]katex['"]/m.test(readFileSync(file, 'utf8')))
      .map((file) => relative(root, file));
    expect(offenders, 'import { Tex, useTex, renderTex } from lab-kit/tex: it loads KaTeX lazily in the browser').toEqual([]);
  });

  it('elements filled by renderTex accept a different innerHTML while hydrating', () => {
    // Until KaTeX has loaded, renderTex returns '' and the server formula stays: React dev would report a mismatch.
    const offenders = sources(join(root, 'src/labs'))
      .filter((file) => /\brenderTex\b/.test(readFileSync(file, 'utf8')))
      .filter((file) => /(?<!suppressHydrationWarning\s+)dangerouslySetInnerHTML=/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(root, file));
    expect(offenders, 'add suppressHydrationWarning before dangerouslySetInnerHTML').toEqual([]);
  });
});
