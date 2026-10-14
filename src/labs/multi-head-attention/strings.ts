import type { Lang, LangText } from '../../i18n';
import type { Regime } from './view';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // Controls
  sentence: { it: 'Frase', en: 'Sentence' },
  query: { it: 'Parola selezionata', en: 'Selected word' },
  heads: { it: 'Numero di teste h', en: 'Number of heads h' },
  modelDim: { it: 'Dimensione del modello', en: 'Model dimension' },
  headView: { it: 'Testa mostrata', en: 'Head shown' },
  viewAll: { it: 'Tutte', en: 'All' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // Titles
  tokensTitle: { it: 'Clicca una parola', en: 'Click a word' },
  mapsTitle: { it: 'Mappe di attenzione', en: 'Attention maps' },
  bringsTitle: { it: 'Che cosa porta ogni testa', en: 'What each head brings' },
  shapesTitle: { it: 'Forme dei tensori', en: 'Tensor shapes' },
  paramsTitle: { it: 'Parametri', en: 'Parameters' },

  previewHint: {
    it: 'Muovi il cursore: la riga evidenziata è la stessa parola in ognuna delle quattro teste.',
    en: 'Move the slider: the highlighted row is the same word in each of the four heads.',
  },
  previewAria: {
    it: 'Quattro mappe di attenzione 9 per 9 affiancate, una per testa: parola precedente, stessa parola, prima parola, diffusa. Riga evidenziata: «{token}».',
    en: 'Four 9 by 9 attention maps side by side, one per head: previous token, same word, first token, diffuse. Highlighted row: “{token}”.',
  },
  toyNote: {
    it: 'Modello giocattolo: dimensione del modello 8, pesi scritti a mano (non addestrati), frase di {n} token.',
    en: 'Toy model: model dimension 8, hand-written weights (not trained), sentence of {n} tokens.',
  },
  mapsUnavailable: {
    it: 'Le mappe esistono solo per il modello giocattolo (dimensione del modello 8 e h = 1, 2 o 4). Per le altre scelte qui sotto trovi forme e conteggi, che valgono per qualsiasi dimensione.',
    en: 'Maps exist only for the toy model (model dimension 8 and h = 1, 2 or 4). For the other choices the shapes and counts below still hold at any size.',
  },
  axesCaption: {
    it: 'Righe: la parola che guarda (query). Colonne: le parole guardate (key). Ogni riga somma a 1.',
    en: 'Rows: the word that looks (query). Columns: the words looked at (keys). Each row sums to 1.',
  },
  axesCaptionMultiples: {
    it: 'Righe e colonne sono i token numerati nell’ordine della frase; ogni riga somma a 1. Scegli una testa per vedere i numeri.',
    en: 'Rows and columns are the tokens numbered in sentence order; each row sums to 1. Pick a head to see the numbers.',
  },
  mapAria: {
    it: 'Testa {head} ({name}): mappa di attenzione {n} per {n}, righe = query, colonne = key. Riga selezionata «{token}»: peso massimo {max} su «{top}».',
    en: 'Head {head} ({name}): {n} by {n} attention map, rows = queries, columns = keys. Selected row “{token}”: largest weight {max} on “{top}”.',
  },
  headName: { it: 'H{head} · {name}', en: 'H{head} · {name}' },
  oneHeadAll: { it: 'tutti e quattro i modelli insieme', en: 'all four patterns together' },

  // What each head brings
  bringsLead: {
    it: 'La parola «{token}» legge da:',
    en: 'The word “{token}” reads from:',
  },
  bringsSpread: {
    it: 'nessuna preferenza (peso massimo {max})',
    en: 'no favorite (largest weight {max})',
  },

  // Shapes panel
  shapeX: { it: 'ingresso', en: 'input' },
  shapeQKV: { it: 'per ogni testa', en: 'per head' },
  shapeScores: { it: 'pesi, per ogni testa', en: 'weights, per head' },
  shapeHead: { it: 'uscita di ogni testa', en: 'output of each head' },
  shapeConcat: { it: 'teste affiancate', en: 'heads side by side' },
  shapeWO: { it: 'proiezione d’uscita', en: 'output projection' },
  shapeOut: { it: 'uscita', en: 'output' },
  splitBarLabel: {
    it: 'Le {d} colonne della proiezione, divise in {h} blocchi da {k}:',
    en: 'The {d} columns of the projection, split into {h} blocks of {k}:',
  },
  splitBarLabelOne: {
    it: 'Le {d} colonne della proiezione, in un solo blocco da {k}:',
    en: 'The {d} columns of the projection, in a single block of {k}:',
  },
  splitBarAriaOne: {
    it: '{d} colonne in un solo blocco di {k} colonne',
    en: '{d} columns in a single block of {k} columns',
  },
  splitBarAria: {
    it: '{d} colonne divise in {h} blocchi di {k} colonne ciascuno',
    en: '{d} columns split into {h} blocks of {k} columns each',
  },
  paramsLine: {
    it: 'Quattro matrici {d}×{d} (query, key, value, uscita): 4 · {d}² = {w}. Bias: 4 · {d} = {b}. Totale: {t}.',
    en: 'Four {d}×{d} matrices (query, key, value, output): 4 · {d}² = {w}. Biases: 4 · {d} = {b}. Total: {t}.',
  },
  noBiasNote: {
    it: 'Il modello giocattolo che calcola le mappe non ha bias; il conteggio sopra è quello di un livello con bias.',
    en: 'The toy model that computes the maps has no biases; the count above is for a layer with biases.',
  },

  // Legend
  legendLow: { it: 'Peso basso → scuro', en: 'Low weight → dark' },
  legendHigh: { it: 'Peso alto → giallo', en: 'High weight → yellow' },
  legendRow: { it: 'Riga della parola selezionata', en: 'Row of the selected word' },
  legendSplit: { it: 'Blocchi di colonne di una testa', en: 'Column blocks of one head' },
  howToRead: {
    it: 'Ogni mappa è la matrice dei pesi α di una testa: la riga i dice come la parola i distribuisce la sua attenzione sulle altre (la riga somma a 1), il colore va dal viola scuro (poco) al giallo (molto). Con «Tutte» vedi le teste affiancate; scegline una per leggere i numeri. Sotto, l’elenco “Che cosa porta ogni testa” riassume la riga selezionata per ciascuna testa. Il pannello delle forme segue i tensori dall’ingresso X all’uscita: le teste sono blocchi di colonne di Q, K, V, vengono affiancate e moltiplicate per la matrice d’uscita. Nei valori: il peso massimo della riga selezionata (una cifra per testa, nell’ordine H1, H2, …), dₖ, il numero di parametri con bias, i pesi di attenzione da memorizzare (h·n²) e le moltiplicazioni-somme dei punteggi (h·n²·dₖ). I pesi sono scritti a mano per far apparire schemi leggibili: in un modello addestrato gli schemi sono meno puliti.',
    en: 'Each map is the weight matrix α of one head: row i says how word i spreads its attention over the others (the row sums to 1), and the color goes from dark purple (little) to yellow (a lot). With “All” you see the heads side by side; pick one to read the numbers. Below, the list “What each head brings” summarizes the selected row for every head. The shapes panel follows the tensors from the input X to the output: the heads are column blocks of Q, K, V, they are placed side by side and multiplied by the output matrix. In the values: the largest weight of the selected row (one number per head, in the order H1, H2, …), dₖ, the number of parameters with biases, the attention weights to store (h·n²) and the multiply-adds of the scores (h·n²·dₖ). The weights are written by hand so that readable patterns appear: in a trained model the patterns are less clean.',
  },

  regime: {
    single: {
      label: { it: 'Una testa sola', en: 'A single head' },
      hint: {
        it: 'Una sola distribuzione per riga: le relazioni si sommano nei punteggi e competono.',
        en: 'One distribution per row: the relations add up in the scores and compete.',
      },
    },
    parallel: {
      label: { it: 'Teste in parallelo', en: 'Heads in parallel' },
      hint: {
        it: 'Più distribuzioni per riga: ogni testa tiene il suo schema e poi le uscite si affiancano.',
        en: 'Several distributions per row: each head keeps its own pattern and the outputs are then placed side by side.',
      },
    },
    shapes: {
      label: { it: 'Solo forme e conteggi', en: 'Shapes and counts only' },
      hint: {
        it: 'Più teste restringono dₖ, ma i parametri non cambiano: dipendono solo dalla dimensione del modello.',
        en: 'More heads shrink dₖ, but the parameters do not change: they depend only on the model dimension.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,
} as const;
