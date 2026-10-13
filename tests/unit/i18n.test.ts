import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/en.json';
import it_ from '../../src/i18n/it.json';
import { defaultLang, isLang, langs, otherLang, t } from '../../src/i18n';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('ui dictionaries', () => {
  it('have exactly the same keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(it_).sort());
  });

  it('have the same placeholders for every key', () => {
    for (const key of Object.keys(it_) as (keyof typeof it_)[]) {
      expect(placeholders(en[key]), key).toEqual(placeholders(it_[key]));
    }
  });

  it('have no empty strings', () => {
    for (const [lang, dict] of [['it', it_], ['en', en]] as const) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length, `${lang}:${key}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('t()', () => {
  it('returns the plain string when there are no vars', () => {
    expect(t('it', 'home.areasTitle')).toBe('Aree');
    expect(t('en', 'nav.switchLang')).toBe('Italiano');
  });

  it('replaces placeholders', () => {
    expect(t('it', 'lesson.minutes', { n: 25 })).toBe('25 min');
    expect(t('en', 'lab.stepOf', { k: 3, n: 10 })).toBe('Step 3 of 10');
  });

  it('replaces every occurrence of a placeholder', () => {
    expect(t('en', 'area.module', { n: 2 })).toBe('Module 2');
  });

  it('leaves unknown placeholders unchanged', () => {
    expect(t('it', 'lab.stepOf', { k: 1 })).toBe('Passo 1 di {n}');
    expect(t('it', 'code.error')).toBe('Errore alla riga {line}');
  });

  it('does not interpret $ patterns in values', () => {
    expect(t('en', 'refs.play', { title: '$& costs $1' })).toBe('Play video: $& costs $1');
  });
});

describe('language helpers', () => {
  it('lists it and en, with it as default', () => {
    expect([...langs]).toEqual(['it', 'en']);
    expect(defaultLang).toBe('it');
  });

  it('isLang accepts only supported languages', () => {
    expect(isLang('it')).toBe(true);
    expect(isLang('en')).toBe(true);
    expect(isLang('fr')).toBe(false);
    expect(isLang(undefined)).toBe(false);
    expect(isLang(42)).toBe(false);
  });

  it('otherLang swaps', () => {
    expect(otherLang('it')).toBe('en');
    expect(otherLang('en')).toBe('it');
  });
});
