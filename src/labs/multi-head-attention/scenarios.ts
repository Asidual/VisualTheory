import type { GuidedPromptData, ScenarioData } from '../types';
import type { MhaParams, Regime } from './view';

export interface WeightCheck {
  /** Head (0-based) whose row for the selected token is inspected. */
  head: number;
  /** Key (token index) in that row. */
  key: number;
  min: number;
  max: number;
}

export interface ShapeCheck {
  dK: number;
  /** Parameter count with biases. */
  params: number;
  weightsStored: number;
  scoreMacs: number;
}

export interface MhaPrompt extends GuidedPromptData<MhaParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    regime: Regime;
    weights?: WeightCheck[];
    shape?: ShapeCheck;
  };
}

export type MhaScenario = ScenarioData<MhaParams, MhaPrompt>;

export const scenarios: MhaScenario[] = [
  {
    id: 'easy',
    title: { it: 'Una testa o più teste', en: 'One head or several' },
    description: {
      it: 'Una frase di 9 token e un modello giocattolo con dimensione del modello 8 e pesi scritti a mano (non addestrati). Clicca «beve» con una testa sola, poi dividi lo stesso calcolo in 2 e in 4 teste: i modelli che una sola testa deve fondere in un’unica distribuzione si separano.',
      en: 'A 9-token sentence and a toy model with model dimension 8 and hand-written weights (not trained). Click “drinks” with a single head, then split the same computation into 2 and 4 heads: the patterns that one head must merge into a single distribution come apart.',
    },
    params: { sentence: 0, h: 1, dModel: 8, head: 0, query: 2 },
    prompts: [
      {
        text: { it: 'Una testa sola (h = 1): a chi guarda «beve»?', en: 'One head (h = 1): whom does “drinks” look at?' },
        apply: { h: 1, head: 0, query: 2 },
        explanation: {
          it: 'Una sola distribuzione deve servire a tutto: «beve» dà 0.59 a sé stesso e 0.37 alla parola precedente «gatto», e quasi nulla (0.04) al primo token «il». Il secondo «beve» e la relazione “stessa parola” non compaiono.',
          en: 'A single distribution has to serve everything: “drinks” gives 0.59 to itself and 0.37 to the previous word “cat”, and almost nothing (0.04) to the first token “the”. The second “drinks” and the “same word” relation do not show up.',
        },
        expect: {
          regime: 'single',
          weights: [
            { head: 0, key: 2, min: 0.55, max: 0.63 },
            { head: 0, key: 1, min: 0.33, max: 0.41 },
            { head: 0, key: 0, min: 0.02, max: 0.07 },
            { head: 0, key: 8, min: 0, max: 0.005 },
          ],
        },
      },
      {
        text: { it: 'Dividi in 4 teste (h = 4) e guarda tutte le mappe.', en: 'Split into 4 heads (h = 4) and look at all the maps.' },
        apply: { h: 4, head: 'all', query: 2 },
        explanation: {
          it: 'Le stesse parole, ora con quattro distribuzioni in parallelo: H1 guarda «gatto» (0.83), H2 divide il peso tra i due «beve» (0.48 e 0.48), H3 guarda il primo token «il» (0.90), H4 è diffusa (nessun peso supera 0.12). Ogni relazione ha la sua testa.',
          en: 'The same words, now with four distributions in parallel: H1 looks at “cat” (0.83), H2 splits its weight between the two “drinks” (0.48 and 0.48), H3 looks at the first token “the” (0.90), H4 is diffuse (no weight above 0.12). Each relation has its own head.',
        },
        expect: {
          regime: 'parallel',
          weights: [
            { head: 0, key: 1, min: 0.8, max: 0.86 },
            { head: 1, key: 2, min: 0.45, max: 0.51 },
            { head: 1, key: 8, min: 0.45, max: 0.51 },
            { head: 2, key: 0, min: 0.87, max: 0.93 },
            { head: 3, key: 4, min: 0.1, max: 0.12 },
          ],
        },
      },
      {
        text: { it: 'Prova h = 2: ogni testa tiene due modelli insieme.', en: 'Try h = 2: each head holds two patterns together.' },
        apply: { h: 2, head: 'all', query: 2 },
        explanation: {
          it: 'Con h = 2 la prima testa contiene “parola precedente” e “stessa parola” sommati (0.65 su «beve», 0.35 su «gatto»), la seconda “prima parola” e “diffusa” (0.72 sul primo token). Meno teste, più modelli fusi in ciascuna.',
          en: 'With h = 2 the first head holds “previous token” and “same word” added together (0.65 on “drinks”, 0.35 on “cat”), the second “first token” and “diffuse” (0.72 on the first token). Fewer heads, more patterns merged in each.',
        },
        expect: {
          regime: 'parallel',
          weights: [
            { head: 0, key: 2, min: 0.62, max: 0.68 },
            { head: 0, key: 1, min: 0.32, max: 0.38 },
            { head: 1, key: 0, min: 0.69, max: 0.75 },
          ],
        },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Teste specializzate', en: 'Specialized heads' },
    description: {
      it: 'Con h = 4 le quattro teste del modello giocattolo hanno quattro schemi riconoscibili. Usa una frase con ripetizioni e punteggiatura: «il gatto dorme , il cane dorme .». Scegli una testa e una parola e leggi i numeri; poi riduci a una testa sola.',
      en: 'With h = 4 the four heads of the toy model have four recognizable patterns. Use a sentence with repeats and punctuation: “the cat sleeps , the dog sleeps .”. Choose a head and a word and read the numbers; then reduce to a single head.',
    },
    params: { sentence: 1, h: 4, dModel: 8, head: 'all', query: 6 },
    prompts: [
      {
        text: { it: 'Guarda la testa H2 (stessa parola) per il secondo «dorme».', en: 'Look at head H2 (same word) for the second “sleeps”.' },
        apply: { head: 1, query: 6 },
        explanation: {
          it: 'La riga del secondo «dorme» ha due picchi uguali: 0.48 sul primo «dorme» e 0.48 su sé stesso. La testa non sa nulla di posizione: le stesse parole si riconoscono e basta.',
          en: 'The row of the second “sleeps” has two equal peaks: 0.48 on the first “sleeps” and 0.48 on itself. The head knows nothing about position: identical words simply recognize each other.',
        },
        expect: {
          regime: 'parallel',
          weights: [
            { head: 1, key: 2, min: 0.45, max: 0.51 },
            { head: 1, key: 6, min: 0.45, max: 0.51 },
          ],
        },
      },
      {
        text: { it: 'Passa alla testa H3 e scegli «cane»: dove guarda?', en: 'Switch to head H3 and pick “dog”: where does it look?' },
        apply: { head: 2, query: 5 },
        explanation: {
          it: 'Divide il peso in tre parti uguali (0.33 ciascuna) tra il primo token, la virgola e il punto, le parole che nel modello giocattolo valgono come “punteggiatura”. Qualunque parola scegli, la riga è la stessa.',
          en: 'It splits the weight into three equal parts (0.33 each) between the first token, the comma and the period, the words that count as “punctuation” in the toy model. Whatever word you pick, the row is the same.',
        },
        expect: {
          regime: 'parallel',
          weights: [
            { head: 2, key: 0, min: 0.3, max: 0.36 },
            { head: 2, key: 3, min: 0.3, max: 0.36 },
            { head: 2, key: 7, min: 0.3, max: 0.36 },
          ],
        },
      },
      {
        text: { it: 'Testa H1 e parola «cane»: quale parola precede?', en: 'Head H1 and the word “dog”: which word comes before?' },
        apply: { head: 0, query: 5 },
        explanation: {
          it: 'H1 mette 0.83 su «il», la parola subito prima di «cane». Il resto del peso (0.08 + 0.08) va a sé stesso e a due posti prima: lo schema è locale e posizionale.',
          en: 'H1 puts 0.83 on “the”, the word right before “dog”. The rest of the weight (0.08 + 0.08) goes to itself and to two places back: the pattern is local and positional.',
        },
        expect: {
          regime: 'parallel',
          weights: [
            { head: 0, key: 4, min: 0.8, max: 0.86 },
            { head: 0, key: 5, min: 0.06, max: 0.1 },
            { head: 0, key: 3, min: 0.06, max: 0.1 },
          ],
        },
      },
      {
        text: { it: 'Stessa parola «cane», ma con una testa sola (h = 1).', en: 'Same word “dog”, but with a single head (h = 1).' },
        apply: { h: 1, head: 0, query: 5 },
        explanation: {
          it: 'Con una testa sola «il», che H1 premiava con 0.83, scende a 0.01: la riga si divide tra la virgola (0.61) e sé stesso (0.38). La relazione “parola precedente” si è persa nella somma dei punteggi.',
          en: 'With a single head “the”, which H1 rewarded with 0.83, drops to 0.01: the row is split between the comma (0.61) and itself (0.38). The “previous token” relation got lost in the sum of the scores.',
        },
        expect: {
          regime: 'single',
          weights: [
            { head: 0, key: 4, min: 0, max: 0.03 },
            { head: 0, key: 3, min: 0.57, max: 0.65 },
            { head: 0, key: 5, min: 0.34, max: 0.42 },
          ],
        },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Forme e parametri', en: 'Shapes and parameters' },
    description: {
      it: 'Qui non servono le mappe: cambia la dimensione del modello e il numero di teste h e guarda le forme dei tensori. Il numero di parametri non dipende da h, mentre dₖ (dimensione del modello diviso h) si restringe e i pesi di attenzione da memorizzare crescono come h·n².',
      en: 'No maps needed here: change the model dimension and the number of heads h and watch the tensor shapes. The parameter count does not depend on h, while dₖ (model dimension divided by h) shrinks and the attention weights to store grow like h·n².',
    },
    params: { sentence: 0, h: 8, dModel: 512, head: 'all', query: 2 },
    prompts: [
      {
        text: { it: 'Da h = 8 a h = 1 con dimensione del modello 512.', en: 'From h = 8 to h = 1 with model dimension 512.' },
        apply: { h: 1 },
        explanation: {
          it: 'dₖ passa da 64 a 512, ma i parametri restano 1 050 624 e le moltiplicazioni di QKᵀ restano 41 472 (n² per la dimensione del modello, con n = 9). Cambia solo come le 512 colonne sono divise: una testa larga invece di otto strette. I pesi di attenzione da memorizzare scendono da 648 a 81.',
          en: 'dₖ goes from 64 to 512, but the parameters stay 1 050 624 and the multiplications of QKᵀ stay 41 472 (n² times the model dimension, with n = 9). Only how the 512 columns are divided changes: one wide head instead of eight narrow ones. The attention weights to store drop from 648 to 81.',
        },
        expect: { regime: 'shapes', shape: { dK: 512, params: 1050624, weightsStored: 81, scoreMacs: 41472 } },
      },
      {
        text: { it: 'Riduci la dimensione del modello a 64 (con h = 8).', en: 'Reduce the model dimension to 64 (with h = 8).' },
        apply: { dModel: 64 },
        explanation: {
          it: 'I parametri scendono a 4 · 64² + 4 · 64 = 16 640: dipendono dal quadrato della dimensione del modello, non da h. Ogni testa ha dₖ = 8 colonne.',
          en: 'The parameters drop to 4 · 64² + 4 · 64 = 16 640: they depend on the square of the model dimension, not on h. Each head has dₖ = 8 columns.',
        },
        expect: { regime: 'shapes', shape: { dK: 8, params: 16640, weightsStored: 648, scoreMacs: 5184 } },
      },
      {
        text: { it: 'Raddoppia le teste: h = 16 con dimensione del modello 512.', en: 'Double the heads: h = 16 with model dimension 512.' },
        apply: { h: 16 },
        explanation: {
          it: 'dₖ si dimezza a 32, i parametri restano 1 050 624 e le moltiplicazioni di QKᵀ restano 41 472. Raddoppiano invece i pesi di attenzione da memorizzare (1296, cioè 16 · 9²): le teste in più non costano parametri, costano memoria.',
          en: 'dₖ halves to 32, the parameters stay 1 050 624 and the multiplications of QKᵀ stay 41 472. What doubles is the attention weights to store (1296, that is 16 · 9²): extra heads cost no parameters, they cost memory.',
        },
        expect: { regime: 'shapes', shape: { dK: 32, params: 1050624, weightsStored: 1296, scoreMacs: 41472 } },
      },
    ],
  },
];

export function getScenario(id: 'easy' | 'medium' | 'hard'): MhaScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
