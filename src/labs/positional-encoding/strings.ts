import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // ---- preview
  previewPair: { it: 'Coppia di dimensioni k', en: 'Dimension pair k' },
  previewHint: {
    it: 'Ogni riga è una posizione, ogni colonna una dimensione. A sinistra le coppie veloci (strisce fitte), a destra le lente (strisce larghe). Muovi il cursore per evidenziare una coppia.',
    en: 'Each row is a position, each column a dimension. Fast pairs on the left (narrow stripes), slow pairs on the right (wide stripes). Move the slider to highlight a pair.',
  },
  previewAria: {
    it: 'Mappa di calore del codice sinusoidale: 64 posizioni (righe) per {d} dimensioni (colonne). Coppia {k} evidenziata: frequenza {omega} radianti per posizione, un giro ogni {period} posizioni.',
    en: 'Heat map of the sinusoidal code: 64 positions (rows) by {d} dimensions (columns). Pair {k} highlighted: frequency {omega} radians per position, one turn every {period} positions.',
  },

  // ---- easy: sinusoidal waves
  sliderPosition: { it: 'Posizione m', en: 'Position m' },
  sliderPair: { it: 'Coppia di dimensioni k', en: 'Dimension pair k' },
  sliderSize: { it: 'Dimensione d dei vettori', en: 'Vector size d' },
  sliderBase: { it: 'Base B', en: 'Base B' },
  mapTitle: { it: 'Posizioni e dimensioni', en: 'Positions and dimensions' },
  mapPositions: { it: 'posizione m ↓', en: 'position m ↓' },
  mapDimensions: { it: 'dimensione →', en: 'dimension →' },
  mapAria: {
    it: 'Mappa di calore del codice sinusoidale: 64 posizioni (righe) per {d} dimensioni (colonne), valori da −1 a 1. Evidenziati: la riga della posizione {m} e la coppia {k}.',
    en: 'Heat map of the sinusoidal code: 64 positions (rows) by {d} dimensions (columns), values from −1 to 1. Highlighted: the row of position {m} and pair {k}.',
  },
  clocksTitle: { it: 'Lancette (una per coppia)', en: 'Clock hands (one per pair)' },
  clocksAria: {
    it: 'Lancette delle coppie alla posizione {m}: ogni coppia è un punto (seno, coseno) su un cerchio, e gira alla propria velocità. Coppia selezionata: {k}.',
    en: 'Clock hands of the pairs at position {m}: each pair is a (sine, cosine) point on a circle, turning at its own speed. Selected pair: {k}.',
  },
  waveTitle: { it: 'Onda della coppia scelta', en: 'Wave of the selected pair' },
  waveX: { it: 'posizione m', en: 'position m' },
  waveAria: {
    it: 'Seno e coseno della coppia {k} in funzione della posizione, da 0 a 63. Periodo {period} posizioni. Alla posizione {m}: seno {sin}, coseno {cos}.',
    en: 'Sine and cosine of pair {k} as a function of position, from 0 to 63. Period {period} positions. At position {m}: sine {sin}, cosine {cos}.',
  },
  dotTitle: { it: 'Prodotto scalare e distanza', en: 'Dot product and distance' },
  dotX: { it: 'distanza n − m', en: 'distance n − m' },
  dotAria: {
    it: 'Prodotto scalare tra il vettore della posizione m e quello della posizione m più la distanza, per distanze da 0 a 63. Vale {zero} a distanza 0, {one} a distanza 1 e {sixteen} a distanza 16. I pallini, calcolati con m = {m}, cadono sulla curva.',
    en: 'Dot product between the vector of position m and that of position m plus the distance, for distances from 0 to 63. It is {zero} at distance 0, {one} at distance 1 and {sixteen} at distance 16. The dots, computed with m = {m}, fall on the curve.',
  },
  fastLabel: { it: 'Coppia veloce', en: 'Fast pair' },
  fastHint: {
    it: 'Fa almeno un giro in 64 posizioni: distingue posizioni vicine, ma si ripete.',
    en: 'Turns at least once in 64 positions: it separates near positions, but it repeats.',
  },
  slowLabel: { it: 'Coppia lenta', en: 'Slow pair' },
  slowHint: {
    it: 'Non fa un giro in 64 posizioni: non separa le vicine, ma distingue posizioni molto lontane.',
    en: 'Does not complete a turn in 64 positions: it does not separate near ones, but it tells far positions apart.',
  },
  legendSine: { it: 'Seno (asse orizzontale della lancetta)', en: 'Sine (horizontal axis of the hand)' },
  legendCosine: { it: 'Coseno (asse verticale della lancetta)', en: 'Cosine (vertical axis of the hand)' },
  legendCurve: { it: 'Curva: somma dei coseni della distanza', en: 'Curve: sum of cosines of the distance' },
  legendDots: { it: 'Pallini: prodotti scalari dei vettori veri', en: 'Dots: dot products of the actual vectors' },
  legendAttnLow: { it: 'Peso 0 → scuro', en: 'Weight 0 → dark' },
  legendAttnHigh: { it: 'Peso 1 → giallo', en: 'Weight 1 → yellow' },
  legendLow: { it: 'Valore −1 → scuro', en: 'Value −1 → dark' },
  legendHigh: { it: 'Valore +1 → giallo', en: 'Value +1 → yellow' },
  howToReadEasy: {
    it: 'Mappa: la riga evidenziata è il vettore della posizione m, la coppia evidenziata sono due colonne vicine. Lancette: ogni coppia è un punto su un cerchio (orizzontale = seno, verticale = coseno), che ruota con la posizione. Grafico del prodotto scalare: sulle ascisse la distanza tra due posizioni.',
    en: 'Map: the highlighted row is the vector of position m, the highlighted pair is two neighboring columns. Hands: each pair is a point on a circle (horizontal = sine, vertical = cosine) that rotates with the position. Dot product chart: the horizontal axis is the distance between two positions.',
  },

  // ---- medium: permutation
  sentenceTitle: { it: 'La frase', en: 'The sentence' },
  sentenceHelp: {
    it: 'Tocca una parola: scambia posto con la vicina di destra (l’ultima con quella di sinistra).',
    en: 'Tap a word: it swaps places with its right-hand neighbor (the last one with its left-hand neighbor).',
  },
  slotAria: { it: 'Posto {slot}: {word}. Scambia con la parola vicina.', en: 'Slot {slot}: {word}. Swap with the neighboring word.' },
  positionsOff: { it: 'Senza posizioni', en: 'No positions' },
  positionsOn: { it: 'Con posizioni', en: 'With positions' },
  positionsGroup: { it: 'Posizioni sommate agli embedding', en: 'Positions added to the embeddings' },
  shuffle: { it: 'Rimescola', en: 'Shuffle' },
  reset: { it: 'Ordine originale', en: 'Original order' },
  matrixTitle: { it: 'Attenzione, in quest’ordine', en: 'Attention, in this order' },
  matrixKeys: { it: 'chiave →', en: 'key →' },
  matrixQueries: { it: 'query ↓', en: 'query ↓' },
  matrixAria: {
    it: 'Mappa di calore della matrice di attenzione {n} per {n} della frase nell’ordine «{sentence}», {mode}. Ogni riga somma a 1.',
    en: 'Heat map of the {n} by {n} attention matrix of the sentence in the order “{sentence}”, {mode}. Each row sums to 1.',
  },
  modeOff: { it: 'senza posizioni', en: 'without positions' },
  modeOn: { it: 'con posizioni', en: 'with positions' },
  tableTitle: { it: 'Output di ogni parola', en: 'Output of each word' },
  tableCaption: {
    it: 'Output di ogni parola nell’ordine originale e nell’ordine attuale. Un segno = significa lo stesso output.',
    en: 'Output of each word in the original order and in the current order. An = sign means the same output.',
  },
  tableWord: { it: 'Parola', en: 'Word' },
  tableOriginal: { it: 'Originale', en: 'Original' },
  tableCurrent: { it: 'Attuale', en: 'Current' },
  originalLabel: { it: 'Ordine originale', en: 'Original order' },
  originalHint: {
    it: 'Rimescola le parole e confronta gli output con quelli di questo ordine.',
    en: 'Shuffle the words and compare the outputs with the ones of this order.',
  },
  blindLabel: { it: 'Equivariante: l’ordine non si vede', en: 'Equivariant: order is invisible' },
  blindHint: {
    it: 'Ogni parola ha lo stesso output di prima. L’uscita è solo rimescolata come l’ingresso.',
    en: 'Every word has the same output as before. The output is just shuffled like the input.',
  },
  awareLabel: { it: 'L’ordine cambia gli output', en: 'Order changes the outputs' },
  awareHint: {
    it: 'Con le posizioni sommate, la stessa parola in un altro posto produce un altro output.',
    en: 'With positions added, the same word in another place produces another output.',
  },
  legendWord: { it: 'Riga/colonna della matrice: una parola nel suo posto', en: 'Matrix row/column: a word in its slot' },
  legendSame: { it: '= stesso output dell’ordine originale', en: '= same output as in the original order' },
  legendChanged: { it: '≠ output diverso', en: '≠ different output' },
  howToReadMedium: {
    it: 'La matrice mostra quanta attenzione dà ogni parola (riga) alle altre (colonne) nell’ordine attuale. La tabella segue ogni parola nello spostamento: se l’output dell’ordine attuale è uguale a quello originale compare =, altrimenti ≠ e la riga diventa più marcata.',
    en: 'The matrix shows how much attention each word (row) gives to the others (columns) in the current order. The table follows each word through the shuffle: when its output in the current order equals the original one an = appears, otherwise ≠ and the row is bolder.',
  },

  // ---- hard: RoPE
  sliderQuery: { it: 'Posizione m della query', en: 'Query position m' },
  sliderKey: { it: 'Posizione n della key', en: 'Key position n' },
  shiftGroup: { it: 'Sposta entrambe', en: 'Move both' },
  shiftDown: { it: 'm e n −1', en: 'm and n −1' },
  shiftUp: { it: 'm e n +1', en: 'm and n +1' },
  planesTitle: { it: 'Quattro coppie ruotate', en: 'Four rotated pairs' },
  planeLabel: { it: 'k = {k} · ω = {omega}', en: 'k = {k} · ω = {omega}' },
  planeContribution: { it: 'contributo', en: 'contribution' },
  planesAria: {
    it: 'Quattro piani, uno per coppia di dimensioni. In ciascuno: la query q e la key k originali (tratteggiate) e le stesse frecce ruotate di m per ω e di n per ω. Il punteggio totale è {score}.',
    en: 'Four planes, one per dimension pair. In each: the original query q and key k (dashed) and the same arrows rotated by m times ω and n times ω. The total score is {score}.',
  },
  scoreTitle: { it: 'Punteggio e distanza', en: 'Score and offset' },
  scoreX: { it: 'distanza m − n', en: 'offset m − n' },
  scoreAria: {
    it: 'Punteggio tra query e key in funzione della distanza m − n, da −31 a 31. Alla distanza {delta} vale {score}; senza posizioni vale {plain}. La curva non dipende da m e n separatamente.',
    en: 'Score between query and key as a function of the offset m − n, from −31 to 31. At offset {delta} it is {score}; without positions it is {plain}. The curve does not depend on m and n separately.',
  },
  attractLabel: { it: 'Punteggio positivo', en: 'Positive score' },
  attractHint: {
    it: 'Dopo le rotazioni q e k puntano più o meno nello stesso verso (prodotto scalare positivo): la softmax dà peso a questa key.',
    en: 'After the rotations q and k point roughly the same way (positive dot product): the softmax gives this key weight.',
  },
  repelLabel: { it: 'Punteggio negativo', en: 'Negative score' },
  repelHint: {
    it: 'Dopo le rotazioni q e k non puntano più nello stesso verso (prodotto scalare negativo): la softmax dà poco peso a questa key.',
    en: 'After the rotations q and k no longer point the same way (negative dot product): the softmax gives this key little weight.',
  },
  legendQuery: { it: 'Query ruotata di m·ω (tratteggiata: originale)', en: 'Query rotated by m·ω (dashed: original)' },
  legendKey: { it: 'Key ruotata di n·ω (tratteggiata: originale)', en: 'Key rotated by n·ω (dashed: original)' },
  legendScore: { it: 'Curva: punteggio in funzione di m − n', en: 'Curve: score as a function of m − n' },
  legendCursor: { it: 'Pallino: la distanza attuale', en: 'Dot: the current offset' },
  howToReadHard: {
    it: 'Ogni piano è una coppia di dimensioni con la sua frequenza ω. Il contributo della coppia è il prodotto scalare tra le due frecce piene. Il grafico mostra il punteggio totale in funzione di m − n: se sposti m e n insieme, il pallino non si muove.',
    en: 'Each plane is a dimension pair with its own frequency ω. The contribution of a pair is the dot product of the two solid arrows. The chart shows the total score as a function of m − n: if you move m and n together, the dot does not move.',
  },
} satisfies Record<string, LangText>;
