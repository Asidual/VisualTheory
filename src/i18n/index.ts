import it from './it.json';
import en from './en.json';

export const langs = ['it', 'en'] as const;
export type Lang = (typeof langs)[number];
export const defaultLang: Lang = 'it';
export type LangText = Record<Lang, string>;
export type UiKey = keyof typeof it;

// Typing en as Record<UiKey, string> makes a missing or extra key a compile error.
const dictionaries: Record<Lang, Record<UiKey, string>> = { it, en };

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (langs as readonly string[]).includes(value);
}

export function otherLang(lang: Lang): Lang {
  return lang === 'it' ? 'en' : 'it';
}

/** Replaces {name} placeholders; unknown placeholders are left unchanged. */
export function t(lang: Lang, key: UiKey, vars?: Record<string, string | number>): string {
  const template = dictionaries[lang][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}
