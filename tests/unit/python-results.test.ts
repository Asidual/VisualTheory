import { describe, expect, it } from 'vitest';
import { summarizeTests, testLabel, testMessage } from '../../src/lib/python/results';
import type { TestResult } from '../../src/lib/python/types';

const make = (over: Partial<TestResult> = {}): TestResult => ({
  name: 'test_length',
  doc: '',
  passed: true,
  message: '',
  ...over,
});

describe('testLabel', () => {
  it('picks the line of the requested language', () => {
    const test = make({ doc: 'it: lunghezza corretta\nen: correct length' });
    expect(testLabel(test, 'it')).toBe('lunghezza corretta');
    expect(testLabel(test, 'en')).toBe('correct length');
  });

  it('tolerates indentation and extra spaces', () => {
    const test = make({ doc: '  it:   uno  \n    en: one' });
    expect(testLabel(test, 'it')).toBe('uno');
    expect(testLabel(test, 'en')).toBe('one');
  });

  it('falls back to the first docstring line when no language line exists', () => {
    expect(testLabel(make({ doc: 'Plain description\nmore' }), 'it')).toBe('Plain description');
  });

  it('falls back to the first line when only the other language is present', () => {
    expect(testLabel(make({ doc: 'it: solo italiano' }), 'en')).toBe('it: solo italiano');
  });

  it('falls back to the test name when there is no docstring', () => {
    expect(testLabel(make({ doc: '' }), 'en')).toBe('test_length');
    expect(testLabel(make({ doc: '   \n  ' }), 'en')).toBe('test_length');
  });
});

describe('testMessage', () => {
  const bilingual = make({ passed: false, message: 'it: atteso 6 punti, ottenuti 5\nen: expected 6 points, got 5' });

  it('picks the message of the requested language', () => {
    expect(testMessage(bilingual, 'it')).toBe('atteso 6 punti, ottenuti 5');
    expect(testMessage(bilingual, 'en')).toBe('expected 6 points, got 5');
  });

  it('keeps multi-line messages together', () => {
    const test = make({ message: 'it: ottenuto\n[1 2]\n[3 4]\nen: got\n[1 2]\n[3 4]' });
    expect(testMessage(test, 'en')).toBe('got\n[1 2]\n[3 4]');
    expect(testMessage(test, 'it')).toBe('ottenuto\n[1 2]\n[3 4]');
  });

  it('returns unmarked messages (e.g. Python errors) unchanged', () => {
    const test = make({ message: 'TypeError: bad operand' });
    expect(testMessage(test, 'it')).toBe('TypeError: bad operand');
  });

  it('returns the whole message when the requested language is missing', () => {
    expect(testMessage(make({ message: 'en: only english' }), 'it')).toBe('en: only english');
  });
});

describe('summarizeTests', () => {
  it('counts passed and failed tests', () => {
    const s = summarizeTests([make(), make({ passed: false }), make({ passed: false })]);
    expect(s).toEqual({ passed: 1, failed: 2, total: 3, allPassed: false });
  });

  it('is allPassed when every test passes', () => {
    expect(summarizeTests([make(), make()])).toEqual({ passed: 2, failed: 0, total: 2, allPassed: true });
  });

  it('is not allPassed when there are no tests', () => {
    expect(summarizeTests([])).toEqual({ passed: 0, failed: 0, total: 0, allPassed: false });
  });
});
