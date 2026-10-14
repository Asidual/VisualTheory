/**
 * Pure math of the BPE lab: a real byte-pair-encoding trainer and tokenizer. No React, no DOM: the same numbers
 * are used by the lab, by the tests and (in Python) by the code exercise of the lesson.
 *
 * Conventions (the lesson explains them):
 * - the text is lowercased and split on whitespace; punctuation stays attached to its word;
 * - every word is a sequence of single characters followed by the end-of-word marker `</w>`, which is a symbol of its own;
 * - training counts adjacent pairs weighted by the frequency of the word type they belong to;
 * - tie rule: among the most frequent pairs, the one met first when the word types are scanned in order of first
 *   appearance, each word from left to right, is merged;
 * - training stops after MAX_MERGES merges or when no pair appears at least MIN_PAIR_COUNT times;
 * - a character that the training corpus never contained is replaced by its UTF-8 bytes (`<0xC3>`), so no input is "unknown".
 */

export const END = '</w>';
export const MAX_CHARS = 1500;
export const MAX_TYPES = 300;
export const MAX_COUNT = 1000;
export const MAX_MERGES = 120;
export const MIN_PAIR_COUNT = 2;
export const TOP_PAIRS = 8;
export const MAX_PHRASE_CHARS = 200;

export type Pair = readonly [string, string];

export interface WordType {
  text: string;
  count: number;
  /** The characters of the word (code points), without the end marker. */
  chars: string[];
}

export interface ParsedCorpus {
  types: WordType[];
  /** Number of word occurrences (sum of the counts). */
  words: number;
  /** Number of characters of the word occurrences, end markers excluded. */
  chars: number;
  /** True when the text was cut (too long) or when some word types were dropped. */
  truncated: boolean;
}

/**
 * Reads the training text. `word*5` is a shorthand for five copies of `word`. Everything is lowercased; the text is cut
 * to MAX_CHARS characters, at most MAX_TYPES different words are kept and a count is at most MAX_COUNT.
 */
export function parseCorpus(raw: string): ParsedCorpus {
  const all = Array.from(raw);
  let truncated = all.length > MAX_CHARS;
  const text = all.slice(0, MAX_CHARS).join('').toLowerCase();
  const counts = new Map<string, number>();
  for (const piece of text.split(/\s+/u)) {
    if (piece === '') continue;
    const shorthand = /^(.+)\*(\d+)$/u.exec(piece);
    const word = shorthand ? shorthand[1] : piece;
    const times = shorthand ? Math.min(MAX_COUNT, Number(shorthand[2])) : 1;
    if (times < 1) continue;
    if (!counts.has(word) && counts.size >= MAX_TYPES) {
      truncated = true;
      continue;
    }
    counts.set(word, Math.min(MAX_COUNT, (counts.get(word) ?? 0) + times));
  }
  const types: WordType[] = [...counts].map(([word, count]) => ({ text: word, count, chars: Array.from(word) }));
  const words = types.reduce((sum, w) => sum + w.count, 0);
  const chars = types.reduce((sum, w) => sum + w.count * w.chars.length, 0);
  return { types, words, chars, truncated };
}

const pairKey = (a: string, b: string) => `${a}\u0001${b}`;

/** Pair counts of a set of words, weighted by frequency, in order of first appearance. */
export function countPairs(symbols: readonly (readonly string[])[], counts: readonly number[]): Map<string, { pair: Pair; count: number }> {
  const result = new Map<string, { pair: Pair; count: number }>();
  for (let i = 0; i < symbols.length; i++) {
    const word = symbols[i];
    for (let j = 0; j + 1 < word.length; j++) {
      const key = pairKey(word[j], word[j + 1]);
      const entry = result.get(key);
      if (entry) entry.count += counts[i];
      else result.set(key, { pair: [word[j], word[j + 1]], count: counts[i] });
    }
  }
  return result;
}

/** Replaces, from left to right and without overlaps, every `a b` by `ab`. Returns the same array if nothing changes. */
export function mergeSymbols(word: readonly string[], pair: Pair): string[] {
  const merged = pair[0] + pair[1];
  const out: string[] = [];
  let i = 0;
  let changed = false;
  while (i < word.length) {
    if (i + 1 < word.length && word[i] === pair[0] && word[i + 1] === pair[1]) {
      out.push(merged);
      i += 2;
      changed = true;
    } else {
      out.push(word[i]);
      i += 1;
    }
  }
  return changed ? out : (word as string[]);
}

export interface PairCount {
  pair: Pair;
  count: number;
}

export interface TrainStep {
  /** The pair merged at this step, and how many times it occurred in the corpus. */
  pair: Pair;
  count: number;
  /** The new symbol. */
  merged: string;
  /** How many pairs shared the highest count (1 = no tie). */
  tied: number;
  /** The most frequent pairs BEFORE the merge: by count (descending), then by first appearance. */
  top: PairCount[];
}

export interface Training {
  corpus: ParsedCorpus;
  merges: Pair[];
  steps: TrainStep[];
  /** Most frequent pairs after the last merge (empty when no pair is left). */
  finalTop: PairCount[];
  stopReason: 'none-left' | 'limit' | 'empty';
  /** states[k][i]: symbols of word type i (end marker included) after k merges. */
  states: string[][][];
  /** Length of the whole corpus in tokens after k merges (end markers count). */
  tokensAt: number[];
  /** Base symbols: the end marker, then the characters of the corpus in code-point order. */
  base: string[];
  baseSet: Set<string>;
  /** The whole vocabulary: base symbols, then the new symbol of every merge (without duplicates). */
  vocab: string[];
  /** vocabAt[k]: vocabulary size after k merges. */
  vocabAt: number[];
  idOf: Map<string, number>;
  rank: Map<string, number>;
}

function topPairs(entries: Map<string, { pair: Pair; count: number }>, limit: number): { top: PairCount[]; tied: number } {
  const list = [...entries.values()].map((e, order) => ({ ...e, order }));
  list.sort((a, b) => b.count - a.count || a.order - b.order);
  const best = list.length > 0 ? list[0].count : 0;
  const tied = list.filter((e) => e.count === best).length;
  return { top: list.slice(0, limit).map(({ pair, count }) => ({ pair, count })), tied };
}

export function train(corpus: ParsedCorpus, maxMerges = MAX_MERGES): Training {
  const counts = corpus.types.map((w) => w.count);
  let current: string[][] = corpus.types.map((w) => [...w.chars, END]);
  const states: string[][][] = [current];
  const tokensOf = (state: readonly (readonly string[])[]) => state.reduce((sum, w, i) => sum + w.length * counts[i], 0);
  const tokensAt = [tokensOf(current)];
  const merges: Pair[] = [];
  const steps: TrainStep[] = [];
  let stopReason: Training['stopReason'] = corpus.types.length === 0 ? 'empty' : 'none-left';
  let finalTop: PairCount[] = [];

  for (;;) {
    const entries = countPairs(current, counts);
    const { top, tied } = topPairs(entries, TOP_PAIRS);
    if (top.length === 0 || top[0].count < MIN_PAIR_COUNT) {
      finalTop = top;
      break;
    }
    if (merges.length >= maxMerges) {
      stopReason = 'limit';
      finalTop = top;
      break;
    }
    const pair = top[0].pair;
    steps.push({ pair, count: top[0].count, merged: pair[0] + pair[1], tied, top });
    merges.push(pair);
    current = current.map((w) => mergeSymbols(w, pair));
    states.push(current);
    tokensAt.push(tokensOf(current));
  }

  const chars = new Set<string>();
  for (const w of corpus.types) for (const ch of w.chars) chars.add(ch);
  const base = [END, ...[...chars].sort()];
  const vocab = [...base];
  const idOf = new Map(vocab.map((s, i) => [s, i] as const));
  const vocabAt = [vocab.length];
  for (const pair of merges) {
    const symbol = pair[0] + pair[1];
    if (!idOf.has(symbol)) {
      idOf.set(symbol, vocab.length);
      vocab.push(symbol);
    }
    vocabAt.push(vocab.length);
  }
  const rank = new Map<string, number>();
  merges.forEach((pair, r) => rank.set(pairKey(pair[0], pair[1]), r));

  return { corpus, merges, steps, finalTop, stopReason, states, tokensAt, base, baseSet: new Set(base), vocab, vocabAt, idOf, rank };
}

export interface Token {
  text: string;
  id: number;
  /** True for a byte of a character the training corpus never contained. */
  byte: boolean;
}

const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

/** `<0xC3>` etc.: the UTF-8 bytes of a character, as symbols. */
export function byteSymbols(char: string): string[] {
  return Array.from(new TextEncoder().encode(char), (b) => `<0x${hex(b)}>`);
}

const BYTE_SYMBOL = /^<0x([0-9A-F]{2})>$/;

/** Splits a word into base symbols: known characters, bytes for unknown ones, then the end marker. */
export function baseSymbols(word: string, baseSet: ReadonlySet<string>): string[] {
  const symbols: string[] = [];
  for (const ch of Array.from(word)) {
    if (baseSet.has(ch)) symbols.push(ch);
    else symbols.push(...byteSymbols(ch));
  }
  symbols.push(END);
  return symbols;
}

/**
 * Tokenizes one word with the first `k` merges. At every round the pair with the lowest rank is merged everywhere
 * (left to right): this is the same as applying the merges one after the other in rank order.
 */
export function encodeSymbols(symbols: readonly string[], training: Training, k: number): string[] {
  let word = [...symbols];
  for (;;) {
    let bestRank = Infinity;
    for (let i = 0; i + 1 < word.length; i++) {
      const r = training.rank.get(pairKey(word[i], word[i + 1]));
      if (r !== undefined && r < k && r < bestRank) bestRank = r;
    }
    if (bestRank === Infinity) return word;
    word = mergeSymbols(word, training.merges[bestRank]);
  }
}

/** Id of a symbol. Bytes of unknown characters get ids after the whole vocabulary: size + byte value. */
export function tokenOf(symbol: string, training: Training): Token {
  const known = training.idOf.get(symbol);
  if (known !== undefined) return { text: symbol, id: known, byte: false };
  const byte = BYTE_SYMBOL.exec(symbol);
  if (byte) return { text: symbol, id: training.vocab.length + parseInt(byte[1], 16), byte: true };
  // A symbol that is neither in the vocabulary nor a byte cannot come out of encodeSymbols; keep a safe value anyway.
  return { text: symbol, id: -1, byte: false };
}

export function encodeWord(word: string, training: Training, k: number): Token[] {
  return encodeSymbols(baseSymbols(word, training.baseSet), training, k).map((s) => tokenOf(s, training));
}

export interface PhraseResult {
  /** One group of tokens per word. */
  groups: Token[][];
  nTokens: number;
  /** Characters without the spaces. */
  nChars: number;
  nWords: number;
  /** Tokens divided by words; 0 for an empty phrase. */
  perWord: number;
  nBytes: number;
}

export function splitPhrase(raw: string): string[] {
  return Array.from(raw).slice(0, MAX_PHRASE_CHARS).join('').toLowerCase().split(/\s+/u).filter((w) => w !== '');
}

export function tokenizePhrase(raw: string, training: Training, k: number): PhraseResult {
  const words = splitPhrase(raw);
  const groups = words.map((w) => encodeWord(w, training, k));
  const nTokens = groups.reduce((sum, g) => sum + g.length, 0);
  const nChars = words.reduce((sum, w) => sum + Array.from(w).length, 0);
  const nBytes = groups.reduce((sum, g) => sum + g.filter((t) => t.byte).length, 0);
  return { groups, nTokens, nChars, nWords: words.length, perWord: words.length === 0 ? 0 : nTokens / words.length, nBytes };
}

export interface Curve {
  /** Vocabulary size after k merges, k = 0 … M. */
  vocab: number[];
  /** Corpus length in tokens divided by the number of words. */
  corpus: number[];
  /** Tokens per word of the test phrase; null when the phrase is empty. */
  phrase: number[] | null;
}

export function curve(training: Training, phrase: string): Curve {
  const words = Math.max(1, training.corpus.words);
  const empty = splitPhrase(phrase).length === 0;
  return {
    vocab: training.vocabAt,
    corpus: training.tokensAt.map((n) => n / words),
    phrase: empty ? null : training.vocabAt.map((_, k) => tokenizePhrase(phrase, training, k).perWord),
  };
}

/** Clamp for the number of merges shown. */
export const clampMerges = (k: number, training: Training) => Math.max(0, Math.min(Math.round(k) || 0, training.merges.length));

/** Positions [i, i + 1] of the next pair to merge in a word, from left to right without overlaps. */
export function nextPairPositions(word: readonly string[], pair: Pair): number[] {
  const positions: number[] = [];
  for (let i = 0; i + 1 < word.length; ) {
    if (word[i] === pair[0] && word[i + 1] === pair[1]) {
      positions.push(i);
      i += 2;
    } else i += 1;
  }
  return positions;
}
