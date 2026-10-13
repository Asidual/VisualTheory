import { defaultLang, isLang, type Lang } from '../i18n';

/** Reads the `[lang]` route param, falling back to the default language. */
export function langFromParams(params: Record<string, string | undefined>): Lang {
  const value = params.lang;
  return isLang(value) ? value : defaultLang;
}
