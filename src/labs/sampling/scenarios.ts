import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ContextId } from './data';
import type { Regime } from './model';

export interface SamplingParams {
  context: ContextId;
  temperature: number;
  /** k >= number of candidates means "off". */
  topK: number;
  /** p = 1 means "off". */
  topP: number;
  seed: number;
}

export interface SamplingPrompt extends GuidedPromptData<SamplingParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    regime: Regime;
    survivors?: number;
    /** Probability of the most likely token after the filters. */
    topProb?: [min: number, max: number];
    /** Probability of picking a nonsense token. */
    risk?: [min: number, max: number];
  };
}

export type SamplingScenario = ScenarioData<SamplingParams, SamplingPrompt>;

export const SEED = 42;
export const TEMPERATURE_RANGE = { min: 0, max: 2, step: 0.05 } as const;
export const TOP_P_RANGE = { min: 0.05, max: 1, step: 0.05 } as const;

export const scenarios: SamplingScenario[] = [
  {
    id: 'easy',
    title: { it: 'Un modello molto sicuro', en: 'A very confident model' },
    description: {
      it: 'Dopo «La capitale della Francia è» il modello dà quasi tutta la probabilità a un solo token. La temperatura può affilare o appiattire la distribuzione; senza filtri, anche i token senza senso restano possibili.',
      en: 'After “The capital of France is” the model puts almost all of the probability on one token. Temperature can sharpen or flatten the distribution; with no filters, even nonsensical tokens stay possible.',
    },
    params: { context: 'capital', temperature: 1, topK: 10, topP: 1, seed: SEED },
    prompts: [
      {
        text: { it: 'Porta la temperatura a 0 e premi «Campiona» più volte.', en: 'Set the temperature to 0 and press “Sample” a few times.' },
        apply: { temperature: 0 },
        explanation: {
          it: 'Con T = 0 si sceglie sempre il token con il logit più alto (decodifica greedy): tutta la probabilità è su «Parigi», sopravvive un solo token e ogni estrazione dà lo stesso risultato.',
          en: 'With T = 0 the highest-logit token is always chosen (greedy decoding): all the probability is on “Paris”, one token survives and every draw gives the same result.',
        },
        expect: { regime: 'deterministic', survivors: 1, topProb: [1, 1] },
      },
      {
        text: { it: 'Abbassa la temperatura a 0.5: cosa succede a «Parigi»?', en: 'Lower the temperature to 0.5: what happens to “Paris”?' },
        apply: { temperature: 0.5 },
        explanation: {
          it: 'Dividere i logit per T < 1 allarga le differenze: «Parigi» passa da circa 92% a circa 99.8% e tutti gli altri token quasi spariscono. Il modello è già sicuro e la temperatura bassa lo rende quasi deterministico.',
          en: 'Dividing the logits by T < 1 widens the differences: “Paris” goes from about 92% to about 99.8% and all the other tokens almost vanish. The model is already confident and a low temperature makes it nearly deterministic.',
        },
        expect: { regime: 'deterministic', survivors: 10, topProb: [0.995, 1] },
      },
      {
        text: { it: 'Porta la temperatura a 2.', en: 'Raise the temperature to 2.' },
        apply: { temperature: 2 },
        explanation: {
          it: 'Con T = 2 i logit vengono dimezzati: «Parigi» scende a circa 58% e gli altri token salgono. Una parte della probabilità (circa 2%) finisce persino su token senza senso, tipo «velocemente» o «banana».',
          en: 'With T = 2 the logits are halved: “Paris” drops to about 58% and the other tokens rise. Some probability (about 2%) even ends up on nonsensical tokens such as “quickly” or “banana”.',
        },
        expect: { regime: 'balanced', survivors: 10, topProb: [0.55, 0.62], risk: [0.01, 0.03] },
      },
      {
        text: { it: 'Imposta top-p a 0.9 (temperatura 1).', en: 'Set top-p to 0.9 (temperature 1).' },
        apply: { topP: 0.9 },
        explanation: {
          it: '«Parigi» ha già il 92% da sola, più di 0.9: il nucleo è fatto da un solo token. Il top-p si adatta alla distribuzione: quando il modello è sicuro, si comporta come greedy.',
          en: '“Paris” alone already has 92%, more than 0.9: the nucleus is a single token. Top-p adapts to the distribution: when the model is confident, it behaves like greedy decoding.',
        },
        expect: { regime: 'deterministic', survivors: 1, topProb: [1, 1] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Tante continuazioni plausibili', en: 'Many plausible continuations' },
    description: {
      it: 'Dopo «C’era una volta un» molti token vanno bene e le probabilità sono vicine tra loro; in fondo restano due token fuori contesto. Qui contano i filtri: top-k taglia un numero fisso di token, top-p un numero che dipende dalla forma della distribuzione.',
      en: 'After “Once upon a time there was a” many tokens fit and the probabilities are close to each other; at the bottom sit two out-of-context tokens. Here the filters matter: top-k cuts a fixed number of tokens, top-p a number that depends on the shape of the distribution.',
    },
    params: { context: 'story', temperature: 1, topK: 10, topP: 1, seed: SEED },
    prompts: [
      {
        text: { it: 'Imposta top-k = 3.', en: 'Set top-k = 3.' },
        apply: { topK: 3 },
        explanation: {
          it: 'Restano solo «piccolo», «giovane» e «principe». Insieme avevano circa il 50% della probabilità e le loro probabilità vengono rinormalizzate (circa 39%, 32%, 29%). Hai tolto anche cinque continuazioni perfettamente sensate: con una distribuzione piatta un k piccolo taglia troppo.',
          en: 'Only “little”, “young” and “prince” remain. Together they had about 50% of the probability and their probabilities are renormalised (about 39%, 32%, 29%). You also removed five perfectly sensible continuations: on a flat distribution a small k cuts too much.',
        },
        expect: { regime: 'balanced', survivors: 3, topProb: [0.38, 0.4], risk: [0, 0] },
      },
      {
        text: { it: 'Imposta top-p = 0.9.', en: 'Set top-p = 0.9.' },
        apply: { topP: 0.9 },
        explanation: {
          it: 'Il nucleo è fatto da 7 token: i due token fuori contesto e «vecchio» escono, tutti gli altri restano. A parità di taglio, top-p ha tenuto molte più opzioni di top-k = 3 perché la distribuzione è piatta: ha bisogno di tanti token per arrivare al 90%.',
          en: 'The nucleus has 7 tokens: the two out-of-context tokens and “old” drop out, all the others stay. At the same cut-off, top-p kept many more options than top-k = 3 because the distribution is flat: it needs many tokens to reach 90%.',
        },
        expect: { regime: 'balanced', survivors: 7, topProb: [0.2, 0.23], risk: [0, 0] },
      },
      {
        text: { it: 'Abbassa la temperatura a 0.5.', en: 'Lower the temperature to 0.5.' },
        apply: { temperature: 0.5 },
        explanation: {
          it: 'Il primo token sale da circa 20% a circa 29%, ma la distribuzione resta ampia: le differenze tra i logit sono piccole (3.0, 2.8, 2.7…), quindi dividere per 0.5 non basta per renderla appuntita. Qui la temperatura da sola fa meno del top-k o del top-p.',
          en: 'The top token rises from about 20% to about 29%, but the distribution stays wide: the logit differences are small (3.0, 2.8, 2.7…), so dividing by 0.5 is not enough to make it peaked. Here temperature alone does less than top-k or top-p.',
        },
        expect: { regime: 'balanced', survivors: 10, topProb: [0.27, 0.3], risk: [0, 0.01] },
      },
      {
        text: { it: 'Temperatura 1.5 e top-p 0.9.', en: 'Temperature 1.5 and top-p 0.9.' },
        apply: { temperature: 1.5, topP: 0.9 },
        explanation: {
          it: 'A temperatura più alta la distribuzione è più piatta e il nucleo si allarga a 8 token (a T = 1 erano 7). Il top-p si applica dopo la temperatura: i due parametri non sono indipendenti.',
          en: 'At a higher temperature the distribution is flatter and the nucleus grows to 8 tokens (at T = 1 it was 7). Top-p is applied after temperature: the two parameters are not independent.',
        },
        expect: { regime: 'balanced', survivors: 8, risk: [0, 0] },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Una lunga coda di rumore', en: 'A long tail of noise' },
    description: {
      it: 'Dopo «Il modo migliore per imparare una lingua è» solo tre token hanno senso; altri dieci, ciascuno con poca probabilità, sono rumore. Presi insieme pesano molto: il rischio di pescare un token senza senso è la somma delle loro probabilità.',
      en: 'After “The best way to learn a language is” only three tokens make sense; ten more, each with little probability, are noise. Taken together they weigh a lot: the risk of drawing a nonsensical token is the sum of their probabilities.',
    },
    params: { context: 'language', temperature: 1, topK: 13, topP: 1, seed: SEED },
    prompts: [
      {
        text: { it: 'Porta la temperatura a 2.', en: 'Raise the temperature to 2.' },
        apply: { temperature: 2 },
        explanation: {
          it: 'Alzando T la coda cresce più della testa: la probabilità di un token senza senso sale da circa 14% (T = 1) a circa 42%. Ogni singolo token rumoroso è improbabile, ma sono tanti.',
          en: 'Raising T makes the tail grow faster than the head: the probability of a nonsensical token rises from about 14% (T = 1) to about 42%. Each noisy token is unlikely on its own, but there are many.',
        },
        expect: { regime: 'risky', survivors: 13, risk: [0.4, 0.45] },
      },
      {
        text: { it: 'Con T = 1.5 prova top-k = 6.', en: 'With T = 1.5 try top-k = 6.' },
        apply: { temperature: 1.5, topK: 6 },
        explanation: {
          it: 'Un k fisso non sa quanti token sensati ci sono: con k = 6 restano i tre buoni più tre rumori, e il rischio resta intorno al 16%. Se k fosse 3 andrebbe bene qui, ma sarebbe troppo stretto nel contesto «C’era una volta» del livello Medio.',
          en: 'A fixed k does not know how many sensible tokens there are: with k = 6 the three good ones stay along with three noisy ones, and the risk remains around 16%. A k of 3 would be fine here, but it would be too tight in the “Once upon a time” context of the Medium level.',
        },
        expect: { regime: 'risky', survivors: 6, risk: [0.15, 0.17] },
      },
      {
        text: { it: 'Imposta top-p = 0.8 (temperatura 1).', en: 'Set top-p = 0.8 (temperature 1).' },
        apply: { topP: 0.8 },
        explanation: {
          it: 'I tre token buoni hanno già l’86% della probabilità: il nucleo li prende e si ferma, tagliando tutta la coda. Il rischio scende a 0 senza dover sapere in anticipo quanti token sono buoni.',
          en: 'The three good tokens already hold 86% of the probability: the nucleus takes them and stops, cutting the whole tail. The risk drops to 0 without having to know in advance how many tokens are good.',
        },
        expect: { regime: 'balanced', survivors: 3, risk: [0, 0] },
      },
      {
        text: { it: 'Temperatura 2 e top-p 0.7: il filtro regge?', en: 'Temperature 2 and top-p 0.7: does the filter hold?' },
        apply: { temperature: 2, topP: 0.7 },
        explanation: {
          it: 'No: a T = 2 la distribuzione è così piatta che per arrivare al 70% servono 6 token, tre dei quali rumorosi, e il rischio torna a circa 22%. A T = 1 lo stesso top-p = 0.7 teneva solo 2 token. La temperatura si applica prima del filtro e lo rende meno efficace.',
          en: 'No: at T = 2 the distribution is so flat that 6 tokens are needed to reach 70%, three of them noisy, and the risk comes back to about 22%. At T = 1 the very same top-p = 0.7 kept only 2 tokens. Temperature is applied before the filter and makes it less effective.',
        },
        expect: { regime: 'risky', survivors: 6, risk: [0.2, 0.25] },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): SamplingScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
