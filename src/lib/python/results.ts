import type { Lang } from '../../i18n';
import type { TestResult } from './types';

/** Human label of a test: the docstring line for `lang` (`it: ...` / `en: ...`), else its first line, else its name. */
export function testLabel(test: TestResult, lang: Lang): string {
  const lines = test.doc
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const prefix = `${lang}:`;
  const localized = lines.find((line) => line.startsWith(prefix));
  if (localized) return localized.slice(prefix.length).trim();
  return lines[0] ?? test.name;
}

/**
 * Failure message in `lang`. Tests write bilingual assert messages as `it: ...` / `en: ...` lines;
 * a message without markers (or without the requested language) is returned as it is.
 */
export function testMessage(test: TestResult, lang: Lang): string {
  const markers = [...test.message.matchAll(/^(it|en):[ \t]*/gm)];
  const mine = markers.findIndex((m) => m[1] === lang);
  if (mine < 0) return test.message;
  const start = (markers[mine].index ?? 0) + markers[mine][0].length;
  const end = markers[mine + 1]?.index ?? test.message.length;
  return test.message.slice(start, end).trim();
}

export function summarizeTests(tests: readonly TestResult[]): {
  passed: number;
  failed: number;
  total: number;
  allPassed: boolean;
} {
  const passed = tests.filter((t) => t.passed).length;
  const total = tests.length;
  return { passed, failed: total - passed, total, allPassed: total > 0 && passed === total };
}
