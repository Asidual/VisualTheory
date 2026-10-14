import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';

export interface BpeParams {
  /** Training text (`word*count` is a shorthand for repeated words). */
  corpus: string;
  /** Number of merges applied (clamped to the number the corpus allows). */
  merges: number;
  /** Test phrase tokenized with the merges learned so far. */
  phrase: string;
}

export type BpePrompt = GuidedPromptData<BpeParams>;
export type BpeScenario = ScenarioData<BpeParams, BpePrompt>;

/** Sennrich et al. (2016): low ×5, lower ×2, newest ×6, widest ×3. */
export const CLASSIC_CORPUS = 'low*5 lower*2 newest*6 widest*3';

/** Regular verb forms: the endings ed and ing are shared by several stems. */
export const VERBS_CORPUS = 'walk*6 walked*5 walking*4 talk*5 talked*4 talking*3 jump*3 jumping*2';

/** A short English text with a few numbers (years, a length, a width). */
export const ENGLISH_CORPUS =
  'the cat and the dog walked to the river in 2023. the river was cold, so the cat walked home and the dog walked home too. ' +
  'the next day the weather was warm and the water was clear, so they walked to the river again. ' +
  'the dog was playing in the water and the cat was sitting on the log. ' +
  'in 2024 the cat and the dog were walking together every morning. ' +
  'they talked about the weather, the river and the long day. the river is 1560 km long and 789 m wide. ' +
  'the dog likes the rain, but the cat likes the sun. friends walk together, friends talk together, and friends are happy together. ' +
  'the cat is happy, the dog is happy and the river is happy too.';

/** Number of merges each preset corpus allows (checked in scenarios.test.ts). */
export const CLASSIC_MERGES = 15;
export const VERBS_MERGES = 20;
export const ENGLISH_MERGES = 77;

export const PRESET_CORPORA = { classic: CLASSIC_CORPUS, verbs: VERBS_CORPUS, english: ENGLISH_CORPUS } as const;

/** The preview: the classic corpus, three merges done, no test phrase. */
export const previewParams: BpeParams = { corpus: CLASSIC_CORPUS, merges: 3, phrase: '' };

export const scenarios: BpeScenario[] = [
  {
    id: 'easy',
    title: { it: 'Le prime fusioni', en: 'The first merges' },
    description: {
      it: 'Il corpus classico di Sennrich: quattro parole con le loro frequenze (scritte come parola*conteggio). Premi «Un passo» e guarda quale coppia viene fusa, perché, e come cambiano i chip.',
      en: 'Sennrich’s classic corpus: four words with their frequencies (written as word*count). Press “One step” and watch which pair is merged, why, and how the chips change.',
    },
    params: { corpus: CLASSIC_CORPUS, merges: 0, phrase: 'lower newest' },
    prompts: [
      {
        text: {
          it: 'Premi «Provalo»: il laboratorio esegue la prima fusione. Prima di essa tre coppie compaiono 9 volte ciascuna: e+s, s+t e t+</w>. Quale è stata fusa?',
          en: 'Press “Try it”: the lab performs the first merge. Before it, three pairs occur 9 times each: e+s, s+t and t+</w>. Which one was merged?',
        },
        apply: { merges: 1 },
        explanation: {
          it: 'e+s: nel corpus compare per prima, scorrendo le parole nell’ordine di prima apparizione e ogni parola da sinistra a destra. È la regola di spareggio, e rende l’addestramento deterministico (premi «Ricomincia» per rivedere la tabella prima della fusione). Alla fusione 2 resta il pareggio tra es+t e t+</w> (9 e 9), alla 3 vince est+</w>.',
          en: 'e+s: it appears first when the words are scanned in order of first appearance, each word from left to right. That is the tie rule, and it makes training deterministic (press “Restart” to see the table again before the merge). At merge 2 es+t and t+</w> still tie (9 and 9); at merge 3 est+</w> wins.',
        },
      },
      {
        text: {
          it: 'Porta le fusioni a 3 e guarda «newest» e «widest»: che cosa hanno in comune adesso?',
          en: 'Set the merges to 3 and look at “newest” and “widest”: what do they share now?',
        },
        apply: { merges: 3 },
        explanation: {
          it: 'Il suffisso est</w> è diventato un unico token, usato 6 + 3 = 9 volte. Nessuno gli ha detto che «-est» è un suffisso: è emerso perché e, s, t e il segno di fine parola compaiono sempre insieme.',
          en: 'The ending est</w> has become a single token, used 6 + 3 = 9 times. Nobody told the algorithm that “-est” is a suffix: it emerged because e, s, t and the end-of-word marker always occur together.',
        },
      },
      {
        text: {
          it: 'Porta le fusioni a 5 e scrivi la frase «lowest»: una parola che non è nel corpus.',
          en: 'Set the merges to 5 and type the phrase “lowest”: a word that is not in the corpus.',
        },
        apply: { merges: 5, phrase: 'lowest' },
        explanation: {
          it: '«lowest» diventa low + est</w>: due token noti, 7 simboli di partenza ridotti a 2. La parola non è mai comparsa, ma «low» viene da low e lower e «est</w>» da newest e widest.',
          en: '“lowest” becomes low + est</w>: two known tokens, 7 starting symbols reduced to 2. The word never appeared, but “low” comes from low and lower and “est</w>” from newest and widest.',
        },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Una parola mai vista', en: 'A word never seen' },
    description: {
      it: 'Un piccolo corpus di verbi. La frase di prova contiene «jumped», che nell’addestramento non compare mai: viene comunque scomposta in pezzi noti, senza alcun token «sconosciuto».',
      en: 'A small corpus of verbs. The test phrase contains “jumped”, which never appears in training: it is still split into known pieces, with no “unknown” token at all.',
    },
    params: { corpus: VERBS_CORPUS, merges: VERBS_MERGES, phrase: 'jumped' },
    prompts: [
      {
        text: {
          it: 'Con tutte le fusioni, guarda «jumped». Quanti token usa e sono tutti nel vocabolario?',
          en: 'With all the merges, look at “jumped”. How many tokens does it use, and are they all in the vocabulary?',
        },
        apply: { merges: VERBS_MERGES, phrase: 'jumped' },
        explanation: {
          it: 'Due token: jump e ed</w>. «jump» viene da jump e jumping, «ed</w>» da walked e talked: la parola nuova è un montaggio di pezzi già visti. Nessun byte, nessun token sconosciuto.',
          en: 'Two tokens: jump and ed</w>. “jump” comes from jump and jumping, “ed</w>” from walked and talked: the new word is an assembly of pieces already seen. No bytes, no unknown token.',
        },
      },
      {
        text: {
          it: 'Riporta le fusioni a 9: la stessa parola ora è più spezzettata. Perché?',
          en: 'Go back to 9 merges: the same word is now more fragmented. Why?',
        },
        apply: { merges: 9, phrase: 'jumped' },
        explanation: {
          it: 'Dopo 9 fusioni esiste già ed</w> (compare in walked e talked), ma «jump» non ancora: j, u, m, p sono ancora separati. Le fusioni arrivano nell’ordine di frequenza, quindi le parti più comuni nascono per prime.',
          en: 'After 9 merges ed</w> already exists (it occurs in walked and talked) but “jump” does not yet: j, u, m, p are still separate. Merges arrive in order of frequency, so the most common parts are born first.',
        },
      },
      {
        text: {
          it: 'Prova una lettera mai vista: la frase «jumpé». Come viene gestita la «é»?',
          en: 'Try a letter never seen: the phrase “jumpé”. How is the “é” handled?',
        },
        apply: { merges: VERBS_MERGES, phrase: 'jumpé' },
        explanation: {
          it: 'La «é» non è nel corpus, quindi viene scritta con i suoi due byte UTF-8, <0xC3> e <0xA9>: due token in più, ma nessun «sconosciuto». Il resto, jump, è un token solo.',
          en: 'The “é” is not in the corpus, so it is written with its two UTF-8 bytes, <0xC3> and <0xA9>: two extra tokens, but nothing is “unknown”. The rest, jump, is a single token.',
        },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Quanto grande il vocabolario?', en: 'How big a vocabulary?' },
    description: {
      it: 'Un testo inglese più lungo. Muovi il numero di fusioni: la sequenza si accorcia ma il vocabolario cresce. Poi prova una frase in italiano e dei numeri: con un vocabolario addestrato sull’inglese si spezzano in molti più token.',
      en: 'A longer English text. Move the number of merges: the sequence gets shorter but the vocabulary grows. Then try a phrase in Italian and some numbers: with a vocabulary trained on English they split into many more tokens.',
    },
    params: { corpus: ENGLISH_CORPUS, merges: 30, phrase: 'the cat walked to the river 2025' },
    prompts: [
      {
        text: {
          it: 'Usa tutte le fusioni con la frase inglese «the cat walked to the river 2025». Quanti token per parola?',
          en: 'Use all the merges with the English phrase “the cat walked to the river 2025”. How many tokens per word?',
        },
        apply: { merges: ENGLISH_MERGES, phrase: 'the cat walked to the river 2025' },
        explanation: {
          it: '9 token per 7 parole, cioè 1.3 per parola: the, cat, walked, to, the e river sono un token ciascuno (segno di fine parola compreso). Il numero 2025 invece si rompe in 202 + 5 + </w>, perché nel corpus i numeri sono rari.',
          en: '9 tokens for 7 words, that is 1.3 per word: the, cat, walked, to, the and river are one token each (end-of-word marker included). The number 2025, instead, breaks into 202 + 5 + </w>, because numbers are rare in the corpus.',
        },
      },
      {
        text: {
          it: 'Ora la frase italiana «il gatto cammina verso il fiume 2025», sempre con tutte le fusioni.',
          en: 'Now the Italian phrase “il gatto cammina verso il fiume 2025”, still with all the merges.',
        },
        apply: { merges: ENGLISH_MERGES, phrase: 'il gatto cammina verso il fiume 2025' },
        explanation: {
          it: '27 token per 7 parole, cioè 3.9 per parola: tre volte la frase inglese, con lo stesso vocabolario e lo stesso significato. Le fusioni sono state apprese su testo inglese, e le parole italiane si rompono quasi in singole lettere. Per questo i modelli contano i token e non le parole.',
          en: '27 tokens for 7 words, that is 3.9 per word: three times the English phrase, with the same vocabulary and the same meaning. The merges were learned on English text, and the Italian words break almost into single letters. That is why models count tokens, not words.',
        },
      },
      {
        text: {
          it: 'Prova solo numeri: «1234567 98765». Cambia il numero di fusioni: quanti token ottieni?',
          en: 'Try numbers only: “1234567 98765”. Change the number of merges: how many tokens do you get?',
        },
        apply: { merges: ENGLISH_MERGES, phrase: '1234567 98765' },
        explanation: {
          it: 'Esattamente una cifra per token (più il segno di fine parola), qualunque sia il numero di fusioni: 14 token per 12 cifre. Nel corpus le cifre non si ripetono abbastanza da essere fuse. Un vocabolario più grande non basta: serve un corpus in cui quella sequenza sia frequente.',
          en: 'Exactly one digit per token (plus the end-of-word marker), whatever the number of merges: 14 tokens for 12 digits. In the corpus digits do not repeat often enough to be merged. A bigger vocabulary is not enough: the corpus must contain that sequence often.',
        },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): BpeScenario {
  return scenarios.find((s) => s.id === id) ?? scenarios[0];
}
