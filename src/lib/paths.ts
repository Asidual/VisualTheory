import { isLang, type Lang } from '../i18n';

/** Base without trailing slash: '/' → '', '/vt/' → '/vt'. */
function normalizeBase(base: string): string {
  const trimmed = base.replace(/\/+$/, '');
  if (trimmed === '') return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function withBase(path: string, base: string = import.meta.env.BASE_URL): string {
  const prefix = normalizeBase(base);
  const rooted = path.startsWith('/') ? path : `/${path}`;
  return `${prefix}${rooted}`;
}

export function homePath(lang: Lang): string {
  return `/${lang}/`;
}

export function areaPath(lang: Lang, area: string): string {
  return `/${lang}/${area}/`;
}

export function lessonPath(lang: Lang, area: string, slug: string): string {
  return `/${lang}/${area}/${slug}/`;
}

export function notationPath(lang: Lang): string {
  return `/${lang}/notation/`;
}

/** Same page in another language; pathname may include base. Always ends with '/'. */
export function switchLangPath(pathname: string, target: Lang, base: string = import.meta.env.BASE_URL): string {
  const prefix = normalizeBase(base);
  let rest = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (prefix && (rest === prefix || rest.startsWith(`${prefix}/`))) {
    rest = rest.slice(prefix.length);
  }
  const segments = rest.split('/').filter(Boolean);
  if (segments.length > 0 && isLang(segments[0])) segments.shift();
  const tail = segments.length > 0 ? `${segments.join('/')}/` : '';
  return `${prefix}/${target}/${tail}`;
}
