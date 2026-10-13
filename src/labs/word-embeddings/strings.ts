import type { Lang, LangText } from '../../i18n';
import type { GroupId } from './embeddings';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const groupNames: Record<GroupId, LangText> = {
  people: { it: 'Persone', en: 'People' },
  countries: { it: 'Paesi', en: 'Countries' },
  capitals: { it: 'Capitali', en: 'Capitals' },
  animals: { it: 'Animali', en: 'Animals' },
  food: { it: 'Cibo', en: 'Food' },
  tech: { it: 'Tecnologia', en: 'Technology' },
  verbs: { it: 'Verbi', en: 'Verbs' },
  adjectives: { it: 'Aggettivi', en: 'Adjectives' },
};

export const strings = {
  toyNote: {
    it: 'Spazio giocattolo: 60 parole in 3 dimensioni disegnate a mano, non vettori reali di word2vec (quelli hanno 100-300 dimensioni e si imparano dai testi).',
    en: 'Toy space: 60 hand-designed words in 3 dimensions, not real word2vec vectors (those have 100-300 dimensions and are learned from text).',
  },
  previewHint: {
    it: 'Sposta λ da 0 a 1: la freccia da «re» applica la differenza donna − uomo e arriva vicino a «regina». Spazio giocattolo, non word2vec reale.',
    en: 'Move λ from 0 to 1: the arrow from “king” applies the woman − man difference and lands next to “queen”. Toy space, not real word2vec.',
  },
  lambda: { it: 'Forza della relazione λ', en: 'Relation strength λ' },
  k: { it: 'Vicini mostrati k', en: 'Neighbours shown k' },
  yaw: { it: 'Ruota la vista (gradi)', en: 'Rotate the view (degrees)' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  wordA: { it: 'Parola di partenza a', en: 'Starting word a' },
  wordB: { it: 'Da togliere b (opzionale)', en: 'Word to remove b (optional)' },
  wordC: { it: 'Da aggiungere c (opzionale)', en: 'Word to add c (optional)' },
  none: { it: '(nessuna)', en: '(none)' },
  excludeInputs: { it: 'Escludi le parole di partenza dai candidati', en: 'Exclude the input words from the candidates' },
  showLabels: { it: 'Mostra tutte le etichette', en: 'Show all labels' },
  readoutTitle: { it: 'Valori esatti nello spazio 3D', en: 'Exact values in the 3D space' },
  neighborsTitle: { it: 'Classifica per similarità coseno', en: 'Ranking by cosine similarity' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  groupsTitle: { it: 'Colori: tipo di parola', en: 'Colours: kind of word' },
  formulaNeighbors: { it: 'Vicini di {a}', en: 'Neighbours of {a}' },
  statusNeighbors: {
    it: 'Vicini di «{a}»: {list}.',
    en: 'Neighbours of “{a}”: {list}.',
  },
  statusAnalogy: {
    it: '{expr} ≈ {answer} (coseno {cos}).',
    en: '{expr} ≈ {answer} (cosine {cos}).',
  },
  previewStatus: {
    it: 'λ = {lambda}: {expr} → parola più vicina «{answer}» (coseno {cos}).',
    en: 'λ = {lambda}: {expr} → nearest word “{answer}” (cosine {cos}).',
  },
  noCandidates: { it: 'nessun candidato', en: 'no candidates' },
  mapAria: {
    it: 'Proiezione 2D dello spazio giocattolo a 3 dimensioni con 60 parole colorate per tipo. Punto cercato: {q}. Parola più vicina: {answer}. L\'elenco sotto riporta la classifica completa.',
    en: 'A 2D projection of the 3-dimensional toy space with 60 words coloured by kind. Query point: {q}. Nearest word: {answer}. The list below gives the full ranking.',
  },
  legendStart: { it: 'Parola di partenza a (anello)', en: 'Starting word a (ring)' },
  legendBC: { it: 'Parole b e c della relazione (anello tratteggiato)', en: 'Words b and c of the relation (dashed ring)' },
  legendRelation: { it: 'Relazione b → c (linea tratteggiata)', en: 'Relation b → c (dashed line)' },
  legendApplied: { it: 'Sua copia a → q (linea continua)', en: 'Its copy a → q (solid line)' },
  legendQuery: { it: 'Punto cercato q', en: 'Query point q' },
  legendNeighbor: { it: 'Parole più vicine a q (cerchio verde)', en: 'Words closest to q (green ring)' },
  howToRead: {
    it: 'Ogni punto è una parola; colore e forma ne indicano il tipo. È un\'ombra 2D di uno spazio 3D: ruotala con il cursore per vedere come cambiano le distanze apparenti. Le somme di vettori però sopravvivono alla proiezione, quindi il parallelogramma resta tale: la freccia tratteggiata va da b a c, la freccia piena è la sua copia che parte da a e arriva nel punto cercato q (rombo). Gli anelli verdi marcano le parole con il coseno più alto rispetto a q. Il coseno confronta solo la direzione dei vettori dall\'origine, quindi i numeri nella classifica sono esatti, mentre a occhio sulla mappa le distanze possono ingannare.',
    en: 'Each dot is a word; its colour and shape show its kind. The chart is a 2D shadow of a 3D space: rotate it with the slider to see how the apparent distances change. Sums of vectors do survive the projection, though, so the parallelogram stays a parallelogram: the dashed arrow goes from b to c, the solid arrow is its copy starting at a and ending at the query point q (diamond). Green rings mark the words with the highest cosine with q. The cosine compares only the directions of the vectors from the origin, so the numbers in the ranking are exact, whereas on the map apparent distances can be misleading.',
  },
} as const;
