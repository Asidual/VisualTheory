import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { END, MAX_MERGES, clampMerges, parseCorpus, tokenizePhrase, train } from './model';
import {
  CLASSIC_CORPUS,
  CLASSIC_MERGES,
  ENGLISH_CORPUS,
  ENGLISH_MERGES,
  PRESET_CORPORA,
  VERBS_CORPUS,
  VERBS_MERGES,
  getScenario,
  previewParams,
  scenarios,
  type BpeParams,
} from './scenarios';

const merged = (id: 'easy' | 'medium' | 'hard', index: number): BpeParams => {
  const s = getScenario(id);
  return { ...s.params, ...s.prompts[index].apply };
};
const run = (p: BpeParams) => {
  const tr = train(parseCorpus(p.corpus));
  const k = clampMerges(p.merges, tr);
  return { tr, k, phrase: tokenizePhrase(p.phrase, tr, k) };
};
const texts = (p: BpeParams) => run(p).phrase.groups.map((g) => g.map((t) => t.text));

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('have at least one guided prompt each and at least 3 in total', () => {
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });

  it('have non-empty texts in every language', () => {
    for (const s of scenarios) {
      for (const lang of langs) {
        expect(s.title[lang].trim()).not.toBe('');
        expect(s.description[lang].trim()).not.toBe('');
        for (const p of s.prompts) {
          expect(p.text[lang].trim()).not.toBe('');
          expect(p.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });

  it('use American spelling in the English texts', () => {
    const english = scenarios
      .flatMap((s) => [s.title.en, s.description.en, ...s.prompts.flatMap((p) => [p.text.en, p.explanation.en])])
      .join(' ');
    expect(english).not.toMatch(/colour|tokenis|normalis|behaviour|favour/i);
  });

  it('keep every parameter inside what the corpus allows', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((_, i) => merged(s.id, i))]) {
        const { tr } = run(p);
        expect(tr.corpus.truncated).toBe(false);
        expect(p.merges).toBeGreaterThanOrEqual(0);
        expect(p.merges).toBeLessThanOrEqual(tr.merges.length);
        expect(p.merges).toBeLessThanOrEqual(MAX_MERGES);
      }
    }
  });

  it('preset corpora allow the announced number of merges, and none of them hits the limit', () => {
    const trained = Object.fromEntries(Object.entries(PRESET_CORPORA).map(([name, corpus]) => [name, train(parseCorpus(corpus))]));
    expect(trained.classic.merges.length).toBe(CLASSIC_MERGES);
    expect(trained.verbs.merges.length).toBe(VERBS_MERGES);
    expect(trained.english.merges.length).toBe(ENGLISH_MERGES);
    for (const tr of Object.values(trained)) expect(tr.stopReason).toBe('none-left');
  });

  it('start from the corpus, the merges and the phrase each scenario is named after', () => {
    expect(getScenario('easy').params).toEqual({ corpus: CLASSIC_CORPUS, merges: 0, phrase: 'lower newest' });
    expect(getScenario('medium').params.corpus).toBe(VERBS_CORPUS);
    expect(getScenario('hard').params.corpus).toBe(ENGLISH_CORPUS);
    expect(previewParams.phrase).toBe('');
  });
});

describe('guided prompts produce the announced outcome', () => {
  it('easy 1: at k = 1 the pairs e+s, s+t and t+</w> tie at 9 and e+s wins; at step 2 two pairs tie, at step 3 none', () => {
    const { tr, k } = run(merged('easy', 0));
    expect(k).toBe(1);
    expect(tr.steps[0]).toMatchObject({ count: 9, tied: 3 });
    expect(tr.steps[0].top.slice(0, 3).map((p) => p.pair.join('+'))).toEqual(['e+s', 's+t', `t+${END}`]);
    expect(tr.merges[0]).toEqual(['e', 's']);
    expect(tr.steps[1]).toMatchObject({ count: 9, tied: 2 });
    expect(tr.steps[2]).toMatchObject({ count: 9, tied: 1 });
    expect(tr.merges[2]).toEqual(['est', END]);
  });

  it(`easy 2: at k = 3 "newest" and "widest" share the token est${END}, used 6 + 3 = 9 times`, () => {
    const { tr, k } = run(merged('easy', 1));
    expect(k).toBe(3);
    const types = tr.corpus.types.map((w) => w.text);
    const last = (word: string) => tr.states[k][types.indexOf(word)].at(-1);
    expect(last('newest')).toBe(`est${END}`);
    expect(last('widest')).toBe(`est${END}`);
    expect(tr.corpus.types[types.indexOf('newest')].count + tr.corpus.types[types.indexOf('widest')].count).toBe(9);
  });

  it('easy 3: at k = 5 "lowest" (never seen) is low + est</w>: 2 tokens instead of 7 symbols', () => {
    const p = merged('easy', 2);
    expect(p.merges).toBe(5);
    expect(texts(p)).toEqual([['low', `est${END}`]]);
    expect(tokenizePhrase('lowest', run(p).tr, 0).nTokens).toBe(7);
  });

  it('medium base: "jumped" is not in the corpus', () => {
    expect(VERBS_CORPUS).not.toContain('jumped');
    const { tr } = run(getScenario('medium').params);
    expect(tr.corpus.types.map((w) => w.text)).not.toContain('jumped');
  });

  it('medium 1: "jumped" is jump + ed</w>, with no bytes and ids inside the vocabulary', () => {
    const r = run(merged('medium', 0));
    expect(r.phrase.groups.map((g) => g.map((t) => t.text))).toEqual([['jump', `ed${END}`]]);
    expect(r.phrase.nBytes).toBe(0);
    for (const t of r.phrase.groups[0]) {
      expect(t.id).toBeGreaterThanOrEqual(0);
      expect(t.id).toBeLessThan(r.tr.vocab.length);
      expect(r.tr.vocab[t.id]).toBe(t.text);
    }
  });

  it('medium 2: at k = 9 ed</w> exists but jump does not yet', () => {
    const p = merged('medium', 1);
    const { tr } = run(p);
    expect(p.merges).toBe(9);
    expect(texts(p)).toEqual([['j', 'u', 'm', 'p', `ed${END}`]]);
    expect(tr.vocab.slice(0, tr.vocabAt[9])).not.toContain('jump');
    expect(tr.vocab.slice(0, tr.vocabAt[9])).toContain(`ed${END}`);
  });

  it('medium 3: "é" is written with its two UTF-8 bytes and the rest is the token jump', () => {
    const r = run(merged('medium', 2));
    expect(r.phrase.groups.map((g) => g.map((t) => t.text))).toEqual([['jump', '<0xC3>', '<0xA9>', END]]);
    expect(r.phrase.nBytes).toBe(2);
  });

  it('hard base: the slider starts inside the range', () => {
    const { tr, k } = run(getScenario('hard').params);
    expect(k).toBe(30);
    expect(tr.merges.length).toBe(ENGLISH_MERGES);
  });

  it('hard 1: the English phrase takes 9 tokens for 7 words (1.3 per word) at the full vocabulary', () => {
    const r = run(merged('hard', 0));
    expect(r.k).toBe(ENGLISH_MERGES);
    expect(r.phrase.nWords).toBe(7);
    expect(r.phrase.nTokens).toBe(9);
    expect(r.phrase.perWord).toBeCloseTo(1.29, 2);
    expect(r.phrase.groups.at(-1)?.map((t) => t.text)).toEqual(['202', '5', END]);
  });

  it('hard 2: the Italian phrase takes 27 tokens for 7 words (3.9 per word), about three times the English phrase', () => {
    const italian = run(merged('hard', 1));
    const english = run(merged('hard', 0));
    expect(italian.phrase.nWords).toBe(7);
    expect(italian.phrase.nTokens).toBe(27);
    expect(italian.phrase.perWord).toBeCloseTo(3.86, 2);
    expect(italian.phrase.perWord / english.phrase.perWord).toBeGreaterThan(2.9);
    expect(italian.phrase.perWord / english.phrase.perWord).toBeLessThan(3.1);
    expect(italian.phrase.nBytes).toBe(0);
  });

  it('hard 3: digits stay one token each, 14 tokens for 12 digits, whatever the number of merges', () => {
    const p = merged('hard', 2);
    const { tr } = run(p);
    for (const k of [0, 10, 30, tr.merges.length]) {
      const r = tokenizePhrase(p.phrase, tr, k);
      expect(r.nTokens).toBe(14);
      expect(r.nChars).toBe(12);
      expect(r.nBytes).toBe(0);
    }
  });

  it('hard: the corpus shrinks from 5.0 to 1.6 tokens per word while the vocabulary goes from 36 to 113', () => {
    const { tr } = run(getScenario('hard').params);
    const words = tr.corpus.words;
    expect(words).toBe(129);
    expect(tr.tokensAt[0] / words).toBeCloseTo(4.98, 2);
    expect(tr.tokensAt[tr.merges.length] / words).toBeCloseTo(1.6, 2);
    expect(tr.vocabAt[0]).toBe(36);
    expect(tr.vocabAt[tr.merges.length]).toBe(113);
  });
});
