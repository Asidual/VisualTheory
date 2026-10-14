import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Testo di addestramento', en: 'Training text' },
  mergesTitle: { it: 'Fusioni', en: 'Merges' },
  corpusTitle: { it: 'Corpus dopo {k} fusioni', en: 'Corpus after {k} merges' },
  pairsTitle: { it: 'Coppie adiacenti prima della fusione {n}', en: 'Adjacent pairs before merge {n}' },
  pairsTitleEnd: { it: 'Coppie adiacenti rimaste', en: 'Adjacent pairs left' },
  vocabTitle: { it: 'Vocabolario', en: 'Vocabulary' },
  phraseTitle: { it: 'Tokenizza una frase', en: 'Tokenize a phrase' },
  chartTitle: { it: 'Token per parola e vocabolario', en: 'Tokens per word vs vocabulary' },
  readoutTitle: { it: 'Valori alla fusione corrente', en: 'Values at the current merge' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  merges: { it: 'Numero di fusioni k', en: 'Number of merges k' },
  corpusLabel: { it: 'Testo (minuscolo; parola*conteggio ripete una parola)', en: 'Text (lowercase; word*count repeats a word)' },
  corpusCap: {
    it: 'Il testo è limitato a {chars} caratteri e {types} parole diverse; il resto viene ignorato.',
    en: 'The text is limited to {chars} characters and {types} different words; the rest is ignored.',
  },
  corpusCut: {
    it: 'Testo troncato: ho tenuto i primi {chars} caratteri e al massimo {types} parole diverse.',
    en: 'Text truncated: I kept the first {chars} characters and at most {types} different words.',
  },
  corpusStats: {
    it: '{words} parole ({types} diverse), {chars} caratteri.',
    en: '{words} words ({types} different), {chars} characters.',
  },
  presets: { it: 'Testi pronti', en: 'Ready-made texts' },
  presetClassic: { it: 'Classico', en: 'Classic' },
  presetVerbs: { it: 'Verbi', en: 'Verbs' },
  presetEnglish: { it: 'Inglese', en: 'English' },
  phraseLabel: { it: 'Frase di prova', en: 'Test phrase' },
  phraseHint: {
    it: 'Usa le fusioni apprese finora, in ordine di rango. Fino a 200 caratteri.',
    en: 'Uses the merges learned so far, in rank order. Up to 200 characters.',
  },

  emptyCorpus: {
    it: 'Scrivi qualche parola: senza testo non c’è niente da addestrare.',
    en: 'Type a few words: with no text there is nothing to train on.',
  },
  noPairs: {
    it: 'Nessuna coppia compare almeno due volte: non c’è niente da fondere.',
    en: 'No pair occurs at least twice: there is nothing to merge.',
  },
  next: {
    it: 'Fusione {n}: {a} + {b} → {ab}, {c} occorrenze.',
    en: 'Merge {n}: {a} + {b} → {ab}, {c} occurrences.',
  },
  nextTie: {
    it: ' {t} coppie hanno questo conteggio: vince la prima per ordine di comparsa.',
    en: ' {t} pairs have this count: the first in order of appearance wins.',
  },
  doneNone: {
    it: 'Fine: nessuna coppia compare più di una volta.',
    en: 'Done: no pair occurs more than once.',
  },
  doneLimit: {
    it: 'Fine: raggiunto il limite di {m} fusioni.',
    en: 'Done: the limit of {m} merges has been reached.',
  },

  moreWords: { it: '… e altre {n} parole diverse', en: '… and {n} more different words' },
  colPair: { it: 'Coppia', en: 'Pair' },
  colCount: { it: 'Conteggio', en: 'Count' },
  colMerged: { it: 'Diventa', en: 'Becomes' },
  pairsNone: { it: 'Nessuna coppia: ogni parola è un solo token.', en: 'No pairs: every word is a single token.' },
  pairTied: { it: 'a pari merito', en: 'tied' },
  pairChosen: { it: 'scelta', en: 'chosen' },

  vocabSizes: {
    it: '{b} simboli di base + {k} fusioni = {v} token.',
    en: '{b} base symbols + {k} merges = {v} tokens.',
  },
  vocabBase: { it: 'Simboli di base', en: 'Base symbols' },
  vocabMerges: { it: 'Ultime fusioni (rango: coppia → nuovo token)', en: 'Latest merges (rank: pair → new token)' },
  vocabHidden: { it: '… e le {n} fusioni precedenti', en: '… and the {n} earlier merges' },
  vocabNone: { it: 'Nessuna fusione ancora.', en: 'No merges yet.' },

  phraseEmpty: { it: 'Scrivi una frase per vederla tokenizzata.', en: 'Type a phrase to see it tokenized.' },
  phraseStats: {
    it: 'token: {t} · caratteri (spazi esclusi): {c} · parole: {w}',
    en: 'tokens: {t} · characters (no spaces): {c} · words: {w}',
  },
  phraseBytes: {
    it: '{n} byte: caratteri mai visti nell’addestramento.',
    en: '{n} bytes: characters never seen in training.',
  },
  idLabel: { it: 'id', en: 'id' },

  chartX: { it: 'dimensione del vocabolario', en: 'vocabulary size' },
  chartY: { it: 'token per parola', en: 'tokens per word' },
  chartAria: {
    it: 'Grafico: token per parola contro dimensione del vocabolario, da {v0} a {v1} token. Il corpus passa da {c0} a {c1} token per parola. Ora k = {k}: vocabolario {v}, corpus {c}{p}.',
    en: 'Chart: tokens per word against vocabulary size, from {v0} to {v1} tokens. The corpus goes from {c0} to {c1} tokens per word. Now k = {k}: vocabulary {v}, corpus {c}{p}.',
  },
  chartAriaPhrase: { it: ', frase {p}', en: ', phrase {p}' },

  legendToken: { it: 'Un token (il colore serve solo a distinguerli)', en: 'A token (the color only tells them apart)' },
  legendNext: { it: 'Tratteggio: la coppia che la prossima fusione incolla', en: 'Dashed: the pair the next merge glues' },
  legendNew: { it: 'Contorno pieno: il token creato dall’ultima fusione', en: 'Solid outline: the token created by the last merge' },
  legendByte: { it: 'Bordo punteggiato: byte di un carattere mai visto', en: 'Dotted border: byte of a character never seen' },
  legendCorpus: { it: 'Linea piena: il corpus di addestramento', en: 'Solid line: the training corpus' },
  legendPhrase: { it: 'Linea tratteggiata: la frase di prova', en: 'Dashed line: the test phrase' },
  howToRead: {
    it: 'Ogni chip è un token; </w> segna la fine di una parola. Nella tabella la riga in alto è la coppia che viene fusa, e nel corpus i chip con il bordo tratteggiato sono le sue occorrenze. Il grafico mette sull’asse orizzontale la dimensione del vocabolario e su quello verticale i token per parola: la linea piena è il corpus, quella tratteggiata la frase di prova, la linea verticale è il k attuale. Sotto ogni chip della frase c’è l’id del token.',
    en: 'Each chip is a token; </w> marks the end of a word. In the table the top row is the pair that gets merged, and in the corpus the chips with a dashed border are its occurrences. The chart puts vocabulary size on the horizontal axis and tokens per word on the vertical axis: the solid line is the corpus, the dashed line the test phrase, the vertical line is the current k. Under every chip of the phrase there is the token id.',
  },

  previewHint: {
    it: 'Muovi k: ogni fusione incolla due simboli che stanno spesso vicini e il corpus si accorcia.',
    en: 'Move k: each merge glues two symbols that often sit side by side and the corpus gets shorter.',
  },
  previewAria: {
    it: 'Il corpus classico dopo {k} fusioni: {words}. Lunghezza totale {n} token.',
    en: 'The classic corpus after {k} merges: {words}. Total length {n} tokens.',
  },
  tokensWord: { it: 'token', en: 'tokens' },

  readoutCorpus: { it: '\\text{corpus}', en: '\\text{corpus}' },
  readoutCorpusPerWord: { it: '\\text{corpus/parola}', en: '\\text{corpus/word}' },
  readoutPhrase: { it: '\\text{frase}', en: '\\text{phrase}' },
  readoutPhrasePerWord: { it: '\\text{frase/parola}', en: '\\text{phrase/word}' },
} satisfies Record<string, LangText>;
