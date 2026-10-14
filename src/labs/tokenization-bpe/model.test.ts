import { describe, expect, it } from 'vitest';
import {
  END,
  MAX_CHARS,
  MAX_COUNT,
  MAX_TYPES,
  byteSymbols,
  clampMerges,
  countPairs,
  curve,
  encodeSymbols,
  encodeWord,
  mergeSymbols,
  nextPairPositions,
  parseCorpus,
  splitPhrase,
  tokenizePhrase,
  train,
} from './model';

const classic = () => train(parseCorpus('low*5 lower*2 newest*6 widest*3'));
const pairText = (pair: readonly [string, string]) => pair.join('+');

describe('parseCorpus', () => {
  it('counts words, lowercases and keeps the order of first appearance', () => {
    const c = parseCorpus('The cat the dog');
    expect(c.types.map((w) => [w.text, w.count])).toEqual([
      ['the', 2],
      ['cat', 1],
      ['dog', 1],
    ]);
    expect(c.words).toBe(4);
    expect(c.chars).toBe(3 + 3 + 3 + 3);
    expect(c.truncated).toBe(false);
  });

  it('understands word*count and adds up repeated words', () => {
    const c = parseCorpus('low*5 lower*2 low');
    expect(c.types.map((w) => [w.text, w.count])).toEqual([
      ['low', 6],
      ['lower', 2],
    ]);
    expect(c.words).toBe(8);
  });

  it('ignores *0, keeps a lone * as an ordinary word and caps a count', () => {
    expect(parseCorpus('a*0 b').types.map((w) => w.text)).toEqual(['b']);
    expect(parseCorpus('*').types.map((w) => w.text)).toEqual(['*']);
    expect(parseCorpus('a*999999').types[0].count).toBe(MAX_COUNT);
  });

  it('cuts the text to MAX_CHARS characters and the number of different words to MAX_TYPES', () => {
    const long = parseCorpus('a '.repeat(MAX_CHARS));
    expect(long.truncated).toBe(true);
    expect(long.words).toBe(MAX_CHARS / 2);
    const many = parseCorpus(Array.from({ length: 400 }, (_, i) => `w${i}`).join(' '));
    expect(many.types.length).toBe(MAX_TYPES);
    expect(many.truncated).toBe(true);
  });

  it('handles empty text and astral characters', () => {
    expect(parseCorpus('   ').types).toEqual([]);
    expect(parseCorpus('😀x').types[0].chars).toEqual(['😀', 'x']);
  });
});

describe('countPairs and mergeSymbols', () => {
  it('weight the pairs by the frequency of the word', () => {
    const counts = countPairs([['a', 'b', END], ['a', 'c']], [5, 2]);
    expect([...counts.values()].map((e) => [pairText(e.pair), e.count])).toEqual([
      ['a+b', 5],
      [`b+${END}`, 5],
      ['a+c', 2],
    ]);
  });

  it('count overlapping occurrences but merge them from left to right without overlaps', () => {
    expect([...countPairs([['a', 'a', 'a']], [1]).values()][0].count).toBe(2);
    expect(mergeSymbols(['a', 'a', 'a'], ['a', 'a'])).toEqual(['aa', 'a']);
    expect(mergeSymbols(['a', 'a', 'a', 'a'], ['a', 'a'])).toEqual(['aa', 'aa']);
    expect(mergeSymbols(['a', 'b', 'a', 'b', 'x'], ['a', 'b'])).toEqual(['ab', 'ab', 'x']);
  });

  it('does not modify its input', () => {
    const word = ['a', 'a', 'a'];
    mergeSymbols(word, ['a', 'a']);
    expect(word).toEqual(['a', 'a', 'a']);
  });
});

describe('train on the classic corpus', () => {
  const tr = classic();

  it('learns the merges of Sennrich et al. with the first-appearance tie rule', () => {
    expect(tr.merges.map(pairText)).toEqual([
      'e+s',
      'es+t',
      `est+${END}`,
      'l+o',
      'lo+w',
      'n+e',
      'ne+w',
      `new+est${END}`,
      `low+${END}`,
      'w+i',
      'wi+d',
      `wid+est${END}`,
      'low+e',
      'lowe+r',
      `lower+${END}`,
    ]);
    expect(tr.stopReason).toBe('none-left');
  });

  it('records the counts and the ties of the first steps', () => {
    expect(tr.steps.slice(0, 5).map((s) => [s.count, s.tied])).toEqual([
      [9, 3],
      [9, 2],
      [9, 1],
      [7, 2],
      [7, 1],
    ]);
    expect(tr.steps[0].top.slice(0, 4).map((p) => [pairText(p.pair), p.count])).toEqual([
      ['e+s', 9],
      ['s+t', 9],
      [`t+${END}`, 9],
      ['w+e', 8],
    ]);
  });

  it('shrinks the corpus and grows the vocabulary one token per merge', () => {
    expect(tr.tokensAt[0]).toBe(5 * 4 + 2 * 6 + 6 * 7 + 3 * 7);
    expect(tr.tokensAt[tr.merges.length]).toBe(16);
    for (let k = 1; k <= tr.merges.length; k++) {
      expect(tr.tokensAt[k]).toBeLessThan(tr.tokensAt[k - 1]);
      expect(tr.vocabAt[k]).toBe(tr.vocabAt[k - 1] + 1);
    }
    expect(tr.vocabAt[0]).toBe(11);
    expect(tr.base[0]).toBe(END);
  });

  it('keeps tokensAt consistent with the stored states', () => {
    tr.states.forEach((state, k) => {
      const sum = state.reduce((s, w, i) => s + w.length * tr.corpus.types[i].count, 0);
      expect(sum).toBe(tr.tokensAt[k]);
    });
  });

  it('stops at the limit it is given', () => {
    const limited = train(parseCorpus('low*5 lower*2 newest*6 widest*3'), 4);
    expect(limited.merges.length).toBe(4);
    expect(limited.stopReason).toBe('limit');
    expect(limited.finalTop.length).toBeGreaterThan(0);
  });
});

describe('training edge cases', () => {
  it('an empty corpus has no merges and does not crash', () => {
    const tr = train(parseCorpus(''));
    expect(tr.merges).toEqual([]);
    expect(tr.stopReason).toBe('empty');
    expect(tr.tokensAt).toEqual([0]);
    const c = curve(tr, 'abc');
    expect(c.corpus).toEqual([0]);
    const phrase = tokenizePhrase('abc', tr, 0); // nothing was seen in training: every letter becomes a byte
    expect([phrase.nTokens, phrase.nBytes]).toEqual([4, 3]);
  });

  it('a corpus where no pair repeats has no merges', () => {
    const tr = train(parseCorpus('ab'));
    expect(tr.merges).toEqual([]);
    expect(tr.stopReason).toBe('none-left');
    expect(tr.finalTop.map((p) => p.count)).toEqual([1, 1]);
  });

  it('merges "aaa" the way the Python exercise does', () => {
    const tr = train(parseCorpus('aaa*3 aaaa*2'));
    expect(tr.merges[0]).toEqual(['a', 'a']);
    expect(tr.states[1].map((w) => w.join(' '))).toEqual(['aa a </w>', 'aa aa </w>']);
  });

  it('does not count a pair across two words', () => {
    const tr = train(parseCorpus('ab*3 ba*3'));
    expect(tr.steps[0].top.some((p) => p.pair[0] === END)).toBe(false);
  });
});

describe('encoding', () => {
  const tr = classic();

  it('splits an unseen word into known sub-words', () => {
    expect(encodeWord('lowest', tr, 5).map((t) => t.text)).toEqual(['low', `est${END}`]);
    expect(encodeWord('lowest', tr, 0).map((t) => t.text)).toEqual(['l', 'o', 'w', 'e', 's', 't', END]);
  });

  it('uses only the first k merges', () => {
    expect(encodeWord('newest', tr, 2).map((t) => t.text)).toEqual(['n', 'e', 'w', 'est', END]);
    expect(encodeWord('newest', tr, 1).map((t) => t.text)).toEqual(['n', 'e', 'w', 'es', 't', END]);
  });

  it('is the same as applying the merges one after the other in rank order', () => {
    const sequential = (symbols: string[], k: number) => {
      let w = symbols;
      for (let r = 0; r < k; r++) w = mergeSymbols(w, tr.merges[r]);
      return w;
    };
    const words = ['lowest', 'newer', 'widest', 'lowerest', 'wew', 'selwe', 'eeee', 'sstt'];
    for (const word of words) {
      const symbols = [...Array.from(word).filter((c) => tr.baseSet.has(c)), END];
      for (let k = 0; k <= tr.merges.length; k++) {
        expect(encodeSymbols(symbols, tr, k)).toEqual(sequential(symbols, k));
      }
    }
  });

  it('applies merges in rank order, not in order of appearance in the word', () => {
    // ranks: 0 = b+c, 1 = bc+</w>, 2 = a+b. The word "abc" must become a|bc</w>, never ab|c.
    const custom = train(parseCorpus('bc*5 ab*4'));
    expect(custom.merges.slice(0, 3).map(pairText)).toEqual(['b+c', `bc+${END}`, 'a+b']);
    expect(encodeWord('abc', custom, 1).map((t) => t.text)).toEqual(['a', 'bc', END]);
    expect(encodeWord('abc', custom, 3).map((t) => t.text)).toEqual(['a', `bc${END}`]);
  });

  it('gives ids inside the vocabulary and distinct ids to distinct tokens', () => {
    const ids = encodeWord('newest', tr, 8).map((t) => t.id);
    expect(ids).toEqual([tr.idOf.get(`newest${END}`)]);
    for (const [symbol, id] of tr.idOf) expect(tr.vocab[id]).toBe(symbol);
  });

  it('replaces a character never seen by its UTF-8 bytes, with ids after the vocabulary', () => {
    expect(byteSymbols('é')).toEqual(['<0xC3>', '<0xA9>']);
    const tokens = encodeWord('lowé', tr, 5);
    expect(tokens.map((t) => t.text)).toEqual(['low', '<0xC3>', '<0xA9>', END]);
    expect(tokens.filter((t) => t.byte).map((t) => t.id)).toEqual([tr.vocab.length + 0xc3, tr.vocab.length + 0xa9]);
    expect(tokens.every((t) => t.id >= 0)).toBe(true);
  });
});

describe('phrases and curves', () => {
  const tr = classic();

  it('counts tokens, characters without spaces and words', () => {
    const r = tokenizePhrase('lower  newest', tr, 0);
    expect(r.nWords).toBe(2);
    expect(r.nChars).toBe(5 + 6);
    expect(r.nTokens).toBe(6 + 7);
    expect(r.perWord).toBeCloseTo(6.5, 10);
    expect(r.nBytes).toBe(0);
  });

  it('is empty-safe', () => {
    const r = tokenizePhrase('   ', tr, 3);
    expect(r).toMatchObject({ nTokens: 0, nWords: 0, nChars: 0, perWord: 0 });
    expect(splitPhrase('')).toEqual([]);
    expect(curve(tr, '  ').phrase).toBeNull();
  });

  it('draws a curve with finite values and as many points as merges + 1', () => {
    const c = curve(tr, 'lowest');
    expect(c.vocab.length).toBe(tr.merges.length + 1);
    expect(c.corpus.length).toBe(tr.merges.length + 1);
    expect(c.phrase?.length).toBe(tr.merges.length + 1);
    for (const v of [...c.corpus, ...(c.phrase ?? [])]) expect(Number.isFinite(v)).toBe(true);
    expect(c.corpus[0]).toBeCloseTo(95 / 16, 10);
    expect(c.corpus[c.corpus.length - 1]).toBe(1);
  });

  it('clamps the number of merges', () => {
    expect(clampMerges(-3, tr)).toBe(0);
    expect(clampMerges(999, tr)).toBe(15);
    expect(clampMerges(Number.NaN, tr)).toBe(0);
    expect(clampMerges(2.6, tr)).toBe(3);
  });

  it('finds the occurrences of the next pair without overlaps', () => {
    expect(nextPairPositions(['a', 'a', 'a', 'a', 'a'], ['a', 'a'])).toEqual([0, 2]);
    expect(nextPairPositions(['x', 'a', 'a'], ['a', 'a'])).toEqual([1]);
  });
});
