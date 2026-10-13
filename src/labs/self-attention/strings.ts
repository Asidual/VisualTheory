import type { Lang, LangText } from '../../i18n';
import type { Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  query: { it: 'Parola selezionata (query)', en: 'Selected word (query)' },
  dimension: { it: 'Dimensione d dei vettori', en: 'Vector dimension d' },
  scalingOn: { it: 'Dividi per √d: attivo', en: 'Divide by √d: on' },
  scalingOff: { it: 'Dividi per √d: spento', en: 'Divide by √d: off' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori per la parola selezionata', en: 'Values for the selected word' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  tokensTitle: { it: 'Clicca una parola', en: 'Click a word' },
  heatmapTitle: { it: 'Matrice di attenzione A', en: 'Attention matrix A' },
  tableTitle: { it: 'Dal prodotto scalare al peso', en: 'From dot product to weight' },
  planeTitle: { it: 'I vettori nel piano (d = 2)', en: 'The vectors in the plane (d = 2)' },
  previewHint: {
    it: 'Muovi il cursore per scegliere la parola: la riga evidenziata mostra a chi presta attenzione.',
    en: 'Move the slider to pick the word: the highlighted row shows whom it attends to.',
  },
  dimsNote: { it: 'd = {d} componenti per vettore', en: 'd = {d} components per vector' },
  axisKeys: { it: 'chiave (k) →', en: 'key (k) →' },
  axisQueries: { it: 'query (q) ↓', en: 'query (q) ↓' },
  tableKey: { it: 'Chiave', en: 'Key' },
  tableRaw: { it: 'q·k', en: 'q·k' },
  tableScore: { it: 'Punteggio', en: 'Score' },
  tableWeight: { it: 'Peso (softmax)', en: 'Weight (softmax)' },
  tableScoreScaled: { it: 'q·k ÷ √{d}', en: 'q·k ÷ √{d}' },
  tableScoreRaw: { it: 'q·k (non diviso)', en: 'q·k (not divided)' },
  tableCaption: {
    it: 'Punteggi e pesi della parola «{token}» verso tutte le parole della frase.',
    en: 'Scores and weights of the word “{token}” toward every word of the sentence.',
  },
  heatmapAria: {
    it: 'Mappa di calore della matrice di attenzione {n} per {n}: ogni riga è una query, ogni colonna una chiave, il numero è il peso (le righe sommano a 1). Riga selezionata: «{token}», peso massimo {max} su «{top}».',
    en: 'Heat map of the {n} by {n} attention matrix: each row is a query, each column a key, the number is the weight (rows sum to 1). Selected row: “{token}”, largest weight {max} on “{top}”.',
  },
  planeAria: {
    it: 'Piano con le frecce K di ogni parola e la freccia Q della parola «{token}»: più una freccia K è allineata alla Q, più è alto il prodotto scalare.',
    en: 'Plane with the K arrow of every word and the Q arrow of the word “{token}”: the better a K arrow is aligned with Q, the higher the dot product.',
  },
  legendQuery: { it: 'Freccia Q della parola selezionata', en: 'Q arrow of the selected word' },
  legendKey: { it: 'Frecce K di tutte le parole', en: 'K arrows of all words' },
  legendRow: { it: 'Riga della parola selezionata', en: 'Row of the selected word' },
  legendLow: { it: 'Peso basso → scuro', en: 'Low weight → dark' },
  legendHigh: { it: 'Peso alto → giallo', en: 'High weight → yellow' },
  howToRead: {
    it: 'Ogni riga della mappa è una parola che «guarda» le altre: il numero in una cella è la quota di attenzione (la riga somma a 1) e il colore la rende visibile, dal viola scuro (poco) al giallo (molto). La tabella mostra come nasce una riga: prodotto scalare q·k, divisione per √d, softmax. Quando d = 2 le frecce nel piano mostrano la stessa cosa in forma geometrica: più una freccia K è allineata alla Q, più alto è il punteggio. Il distintivo in basso dice se la riga è selettiva (sana), satura (una parola prende tutto, il gradiente scompare) o uniforme (nessuna preferenza).',
    en: 'Each row of the map is a word “looking at” the others: the number in a cell is its share of attention (a row sums to 1) and the colour makes it visible, from dark purple (little) to yellow (a lot). The table shows how a row is born: dot product q·k, division by √d, softmax. When d = 2 the arrows in the plane show the same thing geometrically: the better a K arrow is aligned with Q, the higher the score. The badge says whether the row is selective (healthy), saturated (one word takes everything, the gradient vanishes) or uniform (no preference).',
  },
  regime: {
    selective: {
      label: { it: 'Attenzione selettiva', en: 'Selective attention' },
      hint: {
        it: 'Il peso è distribuito con preferenze chiare ma non esclusive: la softmax è sensibile ai punteggi e il gradiente passa.',
        en: 'The weight is spread with clear but non-exclusive preferences: the softmax is sensitive to the scores and the gradient flows.',
      },
    },
    saturated: {
      label: { it: 'Softmax satura', en: 'Saturated softmax' },
      hint: {
        it: 'Una sola parola prende quasi tutto il peso (≥ 95%). La Jacobiana della softmax è quasi nulla: in addestramento il gradiente non arriva ai punteggi.',
        en: 'A single word takes almost all the weight (≥ 95%). The softmax Jacobian is almost zero: in training the gradient does not reach the scores.',
      },
    },
    uniform: {
      label: { it: 'Attenzione uniforme', en: 'Uniform attention' },
      hint: {
        it: 'I pesi sono quasi tutti uguali: la parola non distingue tra le altre e l’output è quasi la media dei valori.',
        en: 'The weights are almost all equal: the word cannot tell the others apart and the output is almost the average of the values.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,
} as const;
