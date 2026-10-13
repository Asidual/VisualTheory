import katex from 'katex';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

function renderTex(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex, { throwOnError: false, displayMode });
}

/** Index of the next unescaped occurrence of `delimiter` at or after `from`, or -1. */
function findClosing(text: string, delimiter: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') {
      i++;
    } else if (text.startsWith(delimiter, i)) {
      return i;
    }
  }
  return -1;
}

/**
 * Turns a plain string with `$...$` (inline) and `$$...$$` (display) math into safe HTML.
 * Text is HTML-escaped, math is rendered with KaTeX (never throws), `\$` is a literal dollar
 * and a `$` with no closing partner is left as is.
 */
export function renderMathText(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' &&text[i + 1] === '$') {
      out += '$';
      i += 2;
    } else if (ch === '$') {
      const display = text[i + 1] === '$';
      const delimiter = display ? '$$' : '$';
      const start = i + delimiter.length;
      const end = findClosing(text, delimiter, start);
      if (end > start) {
        out += renderTex(text.slice(start, end), display);
        i = end + delimiter.length;
      } else {
        out += '$';
        i += 1;
      }
    } else {
      out += escapeHtml(ch);
      i += 1;
    }
  }
  return out;
}
