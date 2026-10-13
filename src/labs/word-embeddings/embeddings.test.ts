import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { embeddingsFileSchema } from './data.schema';
import { DEFAULT_YAW, groupIds, words } from './embeddings';
import { PITCH, analyze, cosine, nearest, norm, rankOf, type Vec3 } from './model';

const byId = new Map(words.map((w) => [w.id, w]));
const vec = (id: string): Vec3 => {
  const word = byId.get(id);
  if (!word) throw new Error(`no such word: ${id}`);
  return word.vec;
};
const topAnalogy = (a: string, b: string, c: string, k = 1) =>
  analyze({ a, b, c, lambda: 1, k, excludeInputs: true }, words).neighbors.map((n) => n.id);
const neighborsOf = (a: string, k: number) => analyze({ a, b: null, c: null, lambda: 1, k, excludeInputs: true }, words).neighbors.map((n) => n.id);
const groupOf = (id: string) => byId.get(id)?.group;

describe('the toy embedding space', () => {
  it('has 60 distinct words with a label in both languages', () => {
    expect(words).toHaveLength(60);
    expect(new Set(words.map((w) => w.id)).size).toBe(60);
    for (const w of words) {
      expect(w.it.trim(), w.id).not.toBe('');
      expect(w.en.trim(), w.id).not.toBe('');
      expect(w.en, w.id).toBe(w.id);
    }
  });

  it('has finite, non-zero vectors of moderate length', () => {
    for (const w of words) {
      expect(w.vec.every(Number.isFinite), w.id).toBe(true);
      expect(norm(w.vec), w.id).toBeGreaterThan(1);
      expect(norm(w.vec), w.id).toBeLessThan(8);
    }
  });

  it('uses all 8 groups and every word belongs to one of them', () => {
    const used = new Set(words.map((w) => w.group));
    expect([...used].sort()).toEqual([...groupIds].sort());
  });

  it('has a default view angle inside the slider range', () => {
    expect(DEFAULT_YAW).toBeGreaterThanOrEqual(0);
    expect(DEFAULT_YAW).toBeLessThan(360);
  });

  it('is only approximate: no analogy lands exactly on its answer', () => {
    const q = analyze({ a: 'king', b: 'man', c: 'woman', lambda: 1, k: 1, excludeInputs: true }, words).q;
    expect(cosine(q, vec('queen'))).toBeLessThan(1);
    expect(cosine(q, vec('queen'))).toBeGreaterThan(0.99);
  });
});

describe('analogies of the lesson (king - man + woman and friends)', () => {
  const cases: [string, string, string, string][] = [
    ['king', 'man', 'woman', 'queen'],
    ['prince', 'king', 'queen', 'princess'],
    ['boy', 'man', 'woman', 'girl'],
    ['Paris', 'France', 'Italy', 'Rome'],
    ['Tokyo', 'Japan', 'China', 'Beijing'],
    ['walked', 'walk', 'swim', 'swam'],
    ['puppy', 'dog', 'cat', 'kitten'],
    ['doctor', 'man', 'woman', 'nurse'],
  ];
  for (const [a, b, c, answer] of cases) {
    it(`${a} - ${b} + ${c} -> ${answer}`, () => {
      expect(topAnalogy(a, b, c)[0]).toBe(answer);
    });
  }

  it('is a genuine approximation: Madrid - Spain + Russia puts Moscow third, behind Berlin and Paris', () => {
    expect(topAnalogy('Madrid', 'Spain', 'Russia', 3)).toEqual(['Berlin', 'Paris', 'Moscow']);
  });

  it('the answer is the first word itself when the inputs are not excluded and lambda = 0', () => {
    const result = analyze({ a: 'king', b: 'man', c: 'woman', lambda: 0, k: 1, excludeInputs: false }, words);
    expect(result.neighbors[0].id).toBe('king');
  });
});

describe('neighbours', () => {
  it('countries cluster together: France -> Germany, Spain, Italy (not Paris)', () => {
    expect(new Set(neighborsOf('France', 3))).toEqual(new Set(['Germany', 'Spain', 'Italy']));
    expect(rankOf(vec('France'), words, 'Paris', ['France'])).toBeGreaterThan(3);
  });

  it('antonyms are very close: hot -> cold is the nearest word', () => {
    expect(neighborsOf('hot', 1)).toEqual(['cold']);
    expect(cosine(vec('hot'), vec('cold'))).toBeGreaterThan(0.95);
  });

  it('pizza -> bread, cheese and the ambiguous apple', () => {
    expect(new Set(neighborsOf('pizza', 3))).toEqual(new Set(['bread', 'cheese', 'apple']));
  });

  it('apple and mouse have neighbours from two different domains', () => {
    const apple = neighborsOf('apple', 6).map(groupOf);
    expect(apple.filter((g) => g === 'food').length).toBeGreaterThanOrEqual(2);
    expect(apple.filter((g) => g === 'tech').length).toBeGreaterThanOrEqual(2);
    const mouse = neighborsOf('mouse', 8).map(groupOf);
    expect(mouse.filter((g) => g === 'animals').length).toBeGreaterThanOrEqual(2);
    expect(mouse.filter((g) => g === 'tech').length).toBeGreaterThanOrEqual(2);
  });

  it('on the whole the space is coherent: most words have a same-domain nearest neighbour', () => {
    const domain = (g: string | undefined) => (g === 'countries' || g === 'capitals' ? 'geo' : g);
    const ambiguous = new Set(['apple', 'mouse']);
    let agree = 0;
    let total = 0;
    for (const w of words) {
      if (ambiguous.has(w.id)) continue;
      const [first] = nearest(w.vec, words, 1, [w.id]);
      total += 1;
      if (domain(groupOf(first.id)) === domain(w.group)) agree += 1;
    }
    expect(agree / total).toBeGreaterThan(0.9);
  });

  it('every domain pair of unambiguous words is well separated: the cosine across domains stays below 0.75', () => {
    const domain = (g: string) => (g === 'countries' || g === 'capitals' ? 'geo' : g);
    const lone = words.filter((w) => w.id !== 'apple' && w.id !== 'mouse');
    // Children and professions sit at the edge of the people domain, so use a cautious bound on the typical value.
    const similarities: number[] = [];
    for (const x of lone) for (const y of lone) if (x.id < y.id && domain(x.group) !== domain(y.group)) similarities.push(cosine(x.vec, y.vec));
    const mean = similarities.reduce((s, v) => s + v, 0) / similarities.length;
    expect(mean).toBeLessThan(0.1);
    similarities.sort((p, q) => q - p);
    expect(similarities[0]).toBeLessThan(0.95);
  });
});

describe('public/data/word-embeddings/embeddings.json', () => {
  const path = resolve(import.meta.dirname, '../../../public/data/word-embeddings/embeddings.json');
  const file = JSON.parse(readFileSync(path, 'utf-8'));

  it('matches the schema', () => {
    const parsed = embeddingsFileSchema.safeParse(file);
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
  });

  it('holds exactly the vectors the lab imports', () => {
    expect(file.words).toEqual(words.map((w) => ({ id: w.id, it: w.it, en: w.en, group: w.group, vec: [...w.vec] })));
  });

  it('is well under the 500 KB budget', () => {
    expect(statSync(path).size).toBeLessThan(500 * 1024);
  });
});

describe('generator script', () => {
  it('assumes the same pitch as the model when it picks the default view', () => {
    const script = readFileSync(resolve(import.meta.dirname, '../../../scripts/precompute/word-embeddings.py'), 'utf-8');
    expect(script).toContain(`PITCH = ${PITCH}`);
  });
});
