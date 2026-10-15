import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { fill, formatGiB, formatInt, formatMemory, pct, strings } from './strings';

describe('number formatting', () => {
  it('formats GiB without trailing zeros', () => {
    expect(formatGiB(2)).toBe('2');
    expect(formatGiB(1.25)).toBe('1.25');
    expect(formatGiB(0.15625)).toBe('0.156');
    expect(formatGiB(64)).toBe('64');
    expect(formatGiB(130.385)).toBe('130');
    expect(formatGiB(13.0385)).toBe('13');
  });
  it('writes the memory bar labels in at most 8 characters (the chart leaves room for no more)', () => {
    expect(formatMemory(2)).toBe('2 GiB');
    expect(formatMemory(1.25)).toBe('1.25 GiB');
    expect(formatMemory(0.0625)).toBe('64 MiB');
    expect(formatMemory(0.5)).toBe('512 MiB');
    expect(formatMemory(0.15625)).toBe('160 MiB');
    for (const gib of [0.0009765625, 0.0625, 0.15625, 0.5, 0.999, 1, 1.25, 13.0385, 64, 130.385, 5120]) {
      expect(formatMemory(gib).length, String(gib)).toBeLessThanOrEqual(8);
    }
  });
  it('groups the thousands with a thin space, the same in every browser', () => {
    expect(formatInt(65536)).toBe('65 536');
    expect(formatInt(128)).toBe('128');
    expect(formatInt(16777216)).toBe('16 777 216');
  });
  it('writes percentages', () => {
    expect(pct(0.125)).toBe('13%');
    expect(pct(0.0390625, 1)).toBe('3.9%');
  });
});

describe('strings', () => {
  it('fills placeholders and leaves unknown ones alone', () => {
    expect(fill({ it: 'a {x} b {y}', en: 'a {x} b {y}' }, 'en', { x: 3 })).toBe('a 3 b {y}');
  });
  it('every entry has non-empty Italian and English text', () => {
    const walk = (value: unknown, path: string) => {
      if (value && typeof value === 'object' && 'it' in value && 'en' in value) {
        for (const lang of langs) expect((value as Record<string, string>)[lang].trim(), `${path}.${lang}`).not.toBe('');
      } else if (value && typeof value === 'object') {
        for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
      }
    };
    walk(strings, 'strings');
  });
  it('keeps the plain-text strings free of underscores and carets (use Unicode subscripts)', () => {
    const walk = (value: unknown, path: string) => {
      if (value && typeof value === 'object' && 'it' in value && 'en' in value) {
        for (const lang of langs) expect((value as Record<string, string>)[lang], `${path}.${lang}`).not.toMatch(/[_^]/);
      } else if (value && typeof value === 'object') {
        for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
      }
    };
    walk(strings, 'strings');
  });
  it('the subtitles (shown in capitals) contain no Greek letters or lone symbols', () => {
    const titles = [
      strings.stepsTitle, strings.plotTitle, strings.memoryTitle, strings.singularTitle, strings.errorTitle, strings.histTitle,
      strings.errBarsTitle, strings.scatterTitle, strings.loadTitle, strings.fpTitle, strings.controlsTitle, strings.readoutTitle,
      strings.promptsTitle, strings.stepsGroup,
    ];
    for (const t of titles) for (const lang of langs) expect(t[lang]).not.toMatch(/[Α-ωΔσ]/);
  });
});
