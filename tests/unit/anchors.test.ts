import { describe, expect, it } from 'vitest';
import { pairAnchors } from '../../src/lib/anchors';

describe('pairAnchors', () => {
  const it_ = [
    { depth: 2, slug: 'intuizione' },
    { depth: 3, slug: 'perche-il-gradiente' },
    { depth: 2, slug: 'derivazione' },
  ];
  const en = [
    { depth: 2, slug: 'intuition' },
    { depth: 3, slug: 'why-the-gradient' },
    { depth: 2, slug: 'derivation' },
  ];

  it('pairs headings by position', () => {
    expect(pairAnchors(it_, en)).toEqual({
      intuizione: 'intuition',
      'perche-il-gradiente': 'why-the-gradient',
      derivazione: 'derivation',
    });
    expect(pairAnchors(en, it_).derivation).toBe('derivazione');
  });

  it('skips headings with no counterpart or a different depth', () => {
    expect(pairAnchors(it_, en.slice(0, 1))).toEqual({ intuizione: 'intuition' });
    expect(pairAnchors(it_, [en[0], { depth: 2, slug: 'x' }, en[2]])).toEqual({
      intuizione: 'intuition',
      derivazione: 'derivation',
    });
  });
});
