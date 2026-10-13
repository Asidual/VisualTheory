import { describe, expect, it } from 'vitest';
import { renderMathText } from '../../src/lib/math-text';

describe('renderMathText', () => {
  it('escapes plain text', () => {
    expect(renderMathText('a < b & "c"')).toBe('a &lt; b &amp; &quot;c&quot;');
  });

  it('renders inline math with KaTeX', () => {
    const html = renderMathText('Il valore $x^2$ cresce');
    expect(html).toContain('katex');
    expect(html.startsWith('Il valore ')).toBe(true);
    expect(html.endsWith(' cresce')).toBe(true);
    expect(html).not.toContain('$');
  });

  it('renders display math with $$', () => {
    expect(renderMathText('$$x^2$$')).toContain('katex-display');
  });

  it('treats \$ as a literal dollar', () => {
    const html = renderMathText('costa \\$5 e \\$6');
    expect(html).toBe('costa $5 e $6');
    expect(html).not.toContain('katex');
  });

  it('leaves an unbalanced $ as is', () => {
    expect(renderMathText('prezzo $5')).toBe('prezzo $5');
    expect(renderMathText('a $x^2$ e $ finale')).toContain('e $ finale');
  });

  it('does not throw on invalid TeX', () => {
    expect(() => renderMathText('$\\frac{$')).not.toThrow();
    expect(renderMathText('$\\badmacro$')).toContain('katex');
  });

  it('escapes HTML around math but not inside the KaTeX output', () => {
    const html = renderMathText('<b>$a<b$</b>');
    expect(html.startsWith('&lt;b&gt;')).toBe(true);
    expect(html).not.toContain('<b>');
  });

  it('returns an empty string for empty input', () => {
    expect(renderMathText('')).toBe('');
  });
});
