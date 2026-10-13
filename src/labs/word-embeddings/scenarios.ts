import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { GroupId } from './embeddings';
import type { Query } from './model';

/** The lab state a scenario or a guided prompt can set. */
export type EmbParams = Query;

/** What a guided prompt claims; scenarios.test.ts checks every claim against the data. */
export type PromptExpectation =
  /** The best candidate is exactly this word. */
  | { kind: 'top'; word: string }
  /** The first `words.length` candidates are exactly these words, in any order. */
  | { kind: 'topSet'; words: string[] }
  /** `word` is not the best candidate, but it is among the first `rank` ones (and exactly at position `rank`). */
  | { kind: 'rank'; word: string; rank: number }
  /** Among the `k` shown neighbours there are at least `min` words of each listed group. */
  | { kind: 'mixed'; groups: GroupId[]; min: number };

export interface EmbPrompt extends GuidedPromptData<EmbParams> {
  expect: PromptExpectation;
}

export type EmbScenario = ScenarioData<EmbParams, EmbPrompt>;

export const K_RANGE = { min: 1, max: 10 } as const;
export const LAMBDA_RANGE = { min: 0, max: 2 } as const;

/** The preview always shows the most famous analogy. */
export const PREVIEW_PARAMS: EmbParams = { a: 'king', b: 'man', c: 'woman', lambda: 1, k: 3, excludeInputs: true };

export const scenarios: EmbScenario[] = [
  {
    id: 'easy',
    title: { it: 'Chi è vicino a chi', en: 'Who is close to whom' },
    description: {
      it: 'Scegli una parola e guarda le sue vicine di casa: le parole che compaiono negli stessi contesti hanno vettori che puntano nella stessa direzione, cioè coseno vicino a 1.',
      en: 'Pick a word and look at its neighbours: words that appear in the same contexts have vectors pointing in the same direction, that is, a cosine close to 1.',
    },
    params: { a: 'cat', b: null, c: null, lambda: 1, k: 5, excludeInputs: true },
    prompts: [
      {
        text: {
          it: 'Cerca i 3 vicini di «Francia» (France).',
          en: 'Look up the 3 neighbours of “France”.',
        },
        apply: { a: 'France', k: 3 },
        explanation: {
          it: 'I più vicini sono Germania, Spagna e Italia: altri paesi, non capitali. Parigi esiste, ma sta più lontana (coseno 0.935): la vicinanza dice «sono dello stesso tipo», non «sono legati da una relazione».',
          en: 'The closest are Germany, Spain and Italy: other countries, not capitals. Paris exists but sits farther away (cosine 0.935): closeness says “same kind of thing”, not “linked by a relation”.',
        },
        expect: { kind: 'topSet', words: ['Germany', 'Spain', 'Italy'] },
      },
      {
        text: {
          it: 'Cerca il vicino più vicino di «caldo» (hot).',
          en: 'Find the single nearest neighbour of “hot”.',
        },
        apply: { a: 'hot', k: 1 },
        explanation: {
          it: 'È «freddo» (cold), il suo contrario, con coseno 0.987. Due parole opposte compaiono negli stessi contesti («una giornata ___»), quindi i loro vettori sono quasi uguali: vicino non vuol dire sinonimo.',
          en: 'It is “cold”, its opposite, with cosine 0.987. Two opposite words appear in the same contexts (“a ___ day”), so their vectors are almost identical: close does not mean synonym.',
        },
        expect: { kind: 'top', word: 'cold' },
      },
      {
        text: {
          it: 'Cerca i 3 vicini di «pizza».',
          en: 'Look up the 3 neighbours of “pizza”.',
        },
        apply: { a: 'pizza', k: 3 },
        explanation: {
          it: 'Pane, formaggio e… «mela/Apple»: le prime due sono cibo, la terza è la parola ambigua che sta tra il cibo e la tecnologia. Ne parliamo nello scenario Difficile.',
          en: 'Bread, cheese and… “apple”: the first two are food, the third is the ambiguous word that sits between food and technology. We come back to it in the Hard scenario.',
        },
        expect: { kind: 'topSet', words: ['bread', 'cheese', 'apple'] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Aritmetica di parole', en: 'Word arithmetic' },
    description: {
      it: 'Una relazione è uno spostamento (offset) quasi costante: sommalo a un\'altra parola e arrivi alla risposta. Qui re − uomo + donna cade vicino a regina. Il cursore λ regola quanto applicare la relazione.',
      en: 'A relation is a nearly constant offset: add it to another word and you land on the answer. Here king − man + woman falls next to queen. The λ slider sets how much of the relation to apply.',
    },
    params: { a: 'king', b: 'man', c: 'woman', lambda: 1, k: 5, excludeInputs: true },
    prompts: [
      {
        text: {
          it: 'Porta λ a 0 e togli la spunta a «Escludi le parole di partenza».',
          en: 'Set λ to 0 and untick “Exclude the input words”.',
        },
        apply: { lambda: 0, excludeInputs: false },
        explanation: {
          it: 'Con λ = 0 il punto cercato è proprio «re»: la parola più vicina è re stesso (coseno 1). Per questo, nelle valutazioni delle analogie, le tre parole di partenza vengono escluse dai candidati.',
          en: 'With λ = 0 the query point is “king” itself, so the nearest word is king (cosine 1). That is why analogy benchmarks leave the three input words out of the candidates.',
        },
        expect: { kind: 'top', word: 'king' },
      },
      {
        text: {
          it: 'Cambia relazione: Parigi − Francia + Italia.',
          en: 'Switch relation: Paris − France + Italy.',
        },
        apply: { a: 'Paris', b: 'France', c: 'Italy', lambda: 1, excludeInputs: true },
        explanation: {
          it: 'La risposta è Roma (coseno 0.999). Lo spostamento «da paese a capitale» è lo stesso per tutte le coppie: è la parte del vettore che codifica la relazione «capitale di».',
          en: 'The answer is Rome (cosine 0.999). The “country to capital” offset is the same for every pair: it is the part of the vector that encodes the relation “capital of”.',
        },
        expect: { kind: 'top', word: 'Rome' },
      },
      {
        text: {
          it: 'Passato dei verbi: camminò − cammina + nuota.',
          en: 'Verb tense: walked − walk + swim.',
        },
        apply: { a: 'walked', b: 'walk', c: 'swim', lambda: 1, excludeInputs: true },
        explanation: {
          it: 'Risultato: nuotò (swam). Anche la grammatica è un offset: «presente → passato» sposta ogni verbo nella stessa direzione.',
          en: 'Result: swam. Grammar is an offset too: “present → past” moves every verb the same way.',
        },
        expect: { kind: 'top', word: 'swam' },
      },
      {
        text: {
          it: 'Cuccioli: cucciolo − cane + gatto.',
          en: 'Young animals: puppy − dog + cat.',
        },
        apply: { a: 'puppy', b: 'dog', c: 'cat', lambda: 1, excludeInputs: true },
        explanation: {
          it: 'Risultato: gattino (kitten). Lo spostamento «da adulto a cucciolo» è applicato al gatto. Nota il secondo classificato, leone: la risposta è corretta ma non l\'unica parola plausibile.',
          en: 'Result: kitten. The “adult to young” offset is applied to the cat. Note the runner-up, lion: the answer is right but not the only plausible word.',
        },
        expect: { kind: 'top', word: 'kitten' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Dove la geometria sbaglia', en: 'Where the geometry fails' },
    description: {
      it: 'Un vettore per parola non basta sempre: le parole ambigue cadono tra due significati, le relazioni non sono mai perfette e gli embedding ereditano i pregiudizi dei testi su cui sono addestrati. In questo spazio giocattolo i difetti sono stati costruiti apposta.',
      en: 'One vector per word is not always enough: ambiguous words land between two meanings, relations are never perfect, and embeddings inherit the biases of the texts they are trained on. In this toy space the flaws were built in on purpose.',
    },
    params: { a: 'apple', b: null, c: null, lambda: 1, k: 6, excludeInputs: true },
    prompts: [
      {
        text: {
          it: 'Guarda i 6 vicini di «mela/Apple» (apple).',
          en: 'Look at the 6 neighbours of “apple”.',
        },
        apply: { a: 'apple', b: null, c: null, k: 6 },
        explanation: {
          it: 'Compaiono sia cibo (pizza, formaggio, pane) sia tecnologia (computer, portatile, telefono). Con un solo vettore per parola, la frutta e l\'azienda vengono mediate in un punto a metà strada: non capisce quale dei due sensi intendi.',
          en: 'Both food (pizza, cheese, bread) and technology (computer, laptop, phone) show up. With a single vector per word, the fruit and the company are averaged into one halfway point: it cannot tell which sense you mean.',
        },
        expect: { kind: 'mixed', groups: ['food', 'tech'], min: 2 },
      },
      {
        text: {
          it: 'Prova dottore − uomo + donna.',
          en: 'Try doctor − man + woman.',
        },
        apply: { a: 'doctor', b: 'man', c: 'woman', lambda: 1, k: 5, excludeInputs: true },
        explanation: {
          it: 'Esce «infermiera» (nurse), non «dottoressa»: in questo spazio la parola «dottore» è un po\' più vicina al lato maschile e «infermiera» a quello femminile, come succede negli embedding reali addestrati su testi con stereotipi (Bolukbasi et al., 2016). Qui l\'effetto è stato inserito apposta, per mostrarlo.',
          en: 'It returns “nurse”, not “female doctor”: in this space “doctor” leans slightly to the male side and “nurse” to the female side, as happens in real embeddings trained on stereotyped text (Bolukbasi et al., 2016). Here the effect was built in on purpose, to show it.',
        },
        expect: { kind: 'top', word: 'nurse' },
      },
      {
        text: {
          it: 'Prova Madrid − Spagna + Russia.',
          en: 'Try Madrid − Spain + Russia.',
        },
        apply: { a: 'Madrid', b: 'Spain', c: 'Russia', lambda: 1, k: 5, excludeInputs: true },
        explanation: {
          it: 'Mosca non è la prima: sono davanti Berlino e Parigi, e Mosca è terza. La coppia Russia → Mosca è irregolare nello spazio giocattolo, come lo sono molte relazioni reali. Guarda sempre la classifica, non solo il primo risultato.',
          en: 'Moscow is not first: Berlin and Paris come before it, and Moscow is third. The Russia → Moscow pair is irregular in the toy space, as many real relations are. Always look at the ranking, not just the first result.',
        },
        expect: { kind: 'rank', word: 'Moscow', rank: 3 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): EmbScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
