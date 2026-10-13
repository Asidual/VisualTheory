import { describe, expect, it } from 'vitest';
import { langFromParams } from '../../src/lib/astro-lang';
import { areaPath, homePath, lessonPath, notationPath, switchLangPath, withBase } from '../../src/lib/paths';

describe('withBase', () => {
  it('is the identity with the root base', () => {
    expect(withBase('/it/', '/')).toBe('/it/');
    expect(withBase('/it/deep-learning/', '/')).toBe('/it/deep-learning/');
  });

  it('prefixes a non-root base, with or without trailing slash', () => {
    expect(withBase('/it/', '/vt')).toBe('/vt/it/');
    expect(withBase('/it/', '/vt/')).toBe('/vt/it/');
  });

  it('accepts paths without leading slash', () => {
    expect(withBase('data/x.json', '/')).toBe('/data/x.json');
    expect(withBase('data/x.json', '/vt')).toBe('/vt/data/x.json');
  });

  it('handles the root path', () => {
    expect(withBase('/', '/vt')).toBe('/vt/');
    expect(withBase('/', '/')).toBe('/');
  });

  it('defaults the base to import.meta.env.BASE_URL', () => {
    expect(withBase('/it/')).toBe(withBase('/it/', import.meta.env.BASE_URL));
  });
});

describe('path builders', () => {
  it('build trailing-slash paths without base', () => {
    expect(homePath('it')).toBe('/it/');
    expect(homePath('en')).toBe('/en/');
    expect(areaPath('it', 'deep-learning')).toBe('/it/deep-learning/');
    expect(lessonPath('it', 'deep-learning', 'gradient-descent')).toBe('/it/deep-learning/gradient-descent/');
    expect(lessonPath('en', 'deep-learning', 'gradient-descent')).toBe('/en/deep-learning/gradient-descent/');
    expect(notationPath('en')).toBe('/en/notation/');
  });
});

describe('switchLangPath', () => {
  it('maps the root to the target home', () => {
    expect(switchLangPath('/', 'en')).toBe('/en/');
  });

  it('swaps the language prefix', () => {
    expect(switchLangPath('/it/', 'en')).toBe('/en/');
    expect(switchLangPath('/en/', 'it')).toBe('/it/');
    expect(switchLangPath('/it/deep-learning/', 'en')).toBe('/en/deep-learning/');
    expect(switchLangPath('/it/notation/', 'en')).toBe('/en/notation/');
  });

  it('adds the trailing slash when missing', () => {
    expect(switchLangPath('/it', 'en')).toBe('/en/');
    expect(switchLangPath('/it/notation', 'en')).toBe('/en/notation/');
  });

  it('keeps the rest of the path (lesson)', () => {
    expect(switchLangPath('/it/deep-learning/gradient-descent/', 'en')).toBe(
      '/en/deep-learning/gradient-descent/',
    );
  });

  it('preserves a non-root base', () => {
    expect(switchLangPath('/vt/it/notation/', 'en', '/vt/')).toBe('/vt/en/notation/');
    expect(switchLangPath('/vt/it/notation/', 'en', '/vt')).toBe('/vt/en/notation/');
    expect(switchLangPath('/vt/', 'en', '/vt/')).toBe('/vt/en/');
    expect(switchLangPath('/vt/it', 'en', '/vt/')).toBe('/vt/en/');
  });

  it('does not treat a path segment that merely starts with the language as a prefix', () => {
    expect(switchLangPath('/italy/', 'en')).toBe('/en/italy/');
  });
});

describe('langFromParams', () => {
  it('returns a supported language', () => {
    expect(langFromParams({ lang: 'en' })).toBe('en');
    expect(langFromParams({ lang: 'it' })).toBe('it');
  });

  it('falls back to the default language', () => {
    expect(langFromParams({})).toBe('it');
    expect(langFromParams({ lang: 'fr' })).toBe('it');
    expect(langFromParams({ lang: undefined })).toBe('it');
  });
});
