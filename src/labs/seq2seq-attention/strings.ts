import type { Lang, LangText } from '../../i18n';
import type { BottleneckRegime, OrderKind } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // ---- easy: alignment ----
  matrixTitle: { it: 'Matrice di allineamento', en: 'Alignment matrix' },
  matrixRows: { it: 'target ↓', en: 'target ↓' },
  matrixCols: { it: 'sorgente →', en: 'source →' },
  matrixScale: { it: 'peso α', en: 'weight α' },
  scoresTitle: { it: 'Punteggi della parola corrente', en: 'Scores of the current word' },
  weightsTitle: { it: 'Pesi di attenzione della parola corrente', en: 'Attention weights of the current word' },
  pairLabel: { it: 'Coppia di frasi', en: 'Sentence pair' },
  pairCat: { it: 'il gatto nero dorme → the black cat sleeps', en: 'il gatto nero dorme → the black cat sleeps' },
  pairCar: { it: 'la macchina rossa di Maria → Maria’s red car', en: 'la macchina rossa di Maria → Maria’s red car' },
  beta: { it: 'Nitidezza β (1 / temperatura)', en: 'Sharpness β (1 / temperature)' },
  stepZero: {
    it: 'Passo 0: nessuna parola target scritta. Premi «Un passo» per calcolare la prima riga della matrice.',
    en: 'Step 0: no target word written yet. Press “One step” to compute the first row of the matrix.',
  },
  toyNote: {
    it: 'Giocattolo: gli stati hⱼ (4 numeri per parola) e gli stati sᵢ del decoder sono inventati a mano; il punteggio è il prodotto scalare e = s·h. Nessun addestramento.',
    en: 'A toy: the states hⱼ (4 numbers per word) and the decoder states sᵢ are invented by hand; the score is the dot product e = s·h. No training.',
  },
  // A formula is a list of parts, one per definition: the lab lays them out in a row that wraps on narrow screens.
  formulaEasy: [
    {
      it: String.raw`e_{ij}=\mathbf{s}_i^{\top}\mathbf{h}_j`,
      en: String.raw`e_{ij}=\mathbf{s}_i^{\top}\mathbf{h}_j`,
    },
    {
      it: String.raw`\alpha_{ij}=\frac{\exp(\beta e_{ij})}{\sum_{k=1}^{T}\exp(\beta e_{ik})}`,
      en: String.raw`\alpha_{ij}=\frac{\exp(\beta e_{ij})}{\sum_{k=1}^{T}\exp(\beta e_{ik})}`,
    },
    {
      it: String.raw`\mathbf{c}_i=\sum_{j=1}^{T}\alpha_{ij}\mathbf{h}_j`,
      en: String.raw`\mathbf{c}_i=\sum_{j=1}^{T}\alpha_{ij}\mathbf{h}_j`,
    },
  ] satisfies readonly LangText[],

  order: {
    none: { it: 'Nessuna parola scritta', en: 'No word written yet' },
    first: { it: 'Prima parola target', en: 'First target word' },
    next: { it: 'Prosegue nella frase sorgente', en: 'Moves on in the source sentence' },
    skip: { it: 'Salta avanti nella frase sorgente', en: 'Jumps ahead in the source sentence' },
    back: { it: 'Torna indietro: l’allineamento si incrocia', en: 'Looks back: the alignment crosses' },
  } satisfies Record<OrderKind, LangText>,
  orderHint: {
    none: { it: 'Le celle della matrice si riempiono una riga alla volta.', en: 'The cells of the matrix fill in one row at a time.' },
    first: {
      it: '«{y}» guarda soprattutto «{x}» (peso {a}).',
      en: '“{y}” looks mostly at “{x}” (weight {a}).',
    },
    next: {
      it: '«{y}» guarda soprattutto «{x}» (peso {a}): va avanti nella frase sorgente senza lasciare indietro parole non ancora guardate.',
      en: '“{y}” looks mostly at “{x}” (weight {a}): it moves forward in the source sentence without leaving behind any word not yet looked at.',
    },
    skip: {
      it: '«{y}» guarda soprattutto «{x}» (peso {a}), saltando almeno una parola sorgente.',
      en: '“{y}” looks mostly at “{x}” (weight {a}), skipping at least one source word.',
    },
    back: {
      it: '«{y}» guarda soprattutto «{x}» (peso {a}), una parola che sta prima di quella del passo precedente.',
      en: '“{y}” looks mostly at “{x}” (weight {a}), a word that comes before the one of the previous step.',
    },
  } satisfies Record<OrderKind, LangText>,

  // ---- medium: scores ----
  planeTitle: { it: 'Il piano degli stati', en: 'The plane of the states' },
  scoresMediumTitle: { it: 'Punteggi', en: 'Scores' },
  weightsMediumTitle: { it: 'Pesi di attenzione', en: 'Attention weights' },
  scoreFunction: { it: 'Funzione di punteggio', en: 'Score function' },
  scoreDot: { it: 'Prodotto scalare', en: 'Dot product' },
  scoreAdditive: { it: 'Additivo', en: 'Additive' },
  sx: { it: 'Stato del decoder s, coordinata x', en: 'Decoder state s, x coordinate' },
  sy: { it: 'Stato del decoder s, coordinata y', en: 'Decoder state s, y coordinate' },
  toyNoteMedium: {
    it: 'Giocattolo: quattro stati dell’encoder fissi nel piano. Il punteggio additivo usa quattro unità nascoste con pesi scelti a mano (non addestrati): la differenza tra due tanh dà un picco dove h = s.',
    en: 'A toy: four fixed encoder states in the plane. The additive score uses four hidden units with hand-set (not trained) weights: the difference of two tanh functions gives a bump where h = s.',
  },
  formulaDot: [
    {
      it: String.raw`e_j=\mathbf{s}^{\top}\mathbf{h}_j`,
      en: String.raw`e_j=\mathbf{s}^{\top}\mathbf{h}_j`,
    },
    { it: String.raw`\text{(Luong)}`, en: String.raw`\text{(Luong)}` },
  ] satisfies readonly LangText[],
  formulaAdditive: [
    {
      it: String.raw`e_j=\mathbf{v}^{\top}\tanh(\mathbf{W}_s\mathbf{s}+\mathbf{W}_h\mathbf{h}_j+\mathbf{b})`,
      en: String.raw`e_j=\mathbf{v}^{\top}\tanh(\mathbf{W}_s\mathbf{s}+\mathbf{W}_h\mathbf{h}_j+\mathbf{b})`,
    },
    { it: String.raw`\text{(Bahdanau)}`, en: String.raw`\text{(Bahdanau)}` },
  ] satisfies readonly LangText[],

  // ---- hard: bottleneck ----
  curveTitle: { it: 'Posizioni recuperate al crescere della frase', en: 'Positions recovered as the sentence grows' },
  curveX: { it: 'parole memorizzate n', en: 'stored words n' },
  curveY: { it: 'frazione giusta', en: 'fraction correct' },
  seriesSingle: { it: 'un solo vettore di d numeri', en: 'one vector of d numbers' },
  seriesAttention: { it: 'attenzione su tutti gli n vettori', en: 'attention over all n vectors' },
  seriesChance: { it: 'caso (1/16)', en: 'chance (1/16)' },
  stripTitle: { it: 'Una sequenza, posizione per posizione', en: 'One sequence, position by position' },
  stripSingle: { it: 'un vettore', en: 'one vector' },
  stripAttention: { it: 'attenzione', en: 'attention' },
  dim: { it: 'Dimensione d del vettore', en: 'Vector size d' },
  length: { it: 'Parole da memorizzare n', en: 'Words to store n' },
  toyNoteHard: {
    it: 'Giocattolo: 16 parole, ognuna è un vettore casuale di ±1 lungo d; anche le posizioni sono vettori casuali. Il vettore unico è m = Σ pₖ ⊙ w, l’attenzione tiene tutte le coppie. Seme fisso, 24 sequenze per ogni n; un pareggio conta come errore.',
    en: 'A toy: 16 words, each a random vector of ±1 of length d; positions are random vectors too. The single vector is m = Σ pₖ ⊙ w, attention keeps all the pairs. Fixed seed, 24 sequences for each n; a tie counts as a mistake.',
  },
  formulaHard: [
    {
      it: String.raw`\mathbf{m}=\sum_{k=1}^{n}\mathbf{p}_k\odot\mathbf{w}_{t_k}`,
      en: String.raw`\mathbf{m}=\sum_{k=1}^{n}\mathbf{p}_k\odot\mathbf{w}_{t_k}`,
    },
    {
      it: String.raw`\text{contro}\quad \{(\mathbf{p}_k,\mathbf{w}_{t_k})\}_{k=1}^{n}`,
      en: String.raw`\text{versus}\quad \{(\mathbf{p}_k,\mathbf{w}_{t_k})\}_{k=1}^{n}`,
    },
  ] satisfies readonly LangText[],
  regime: {
    holds: {
      label: { it: 'Il vettore unico regge', en: 'The single vector holds up' },
      hint: {
        it: 'Con n = {n} e d = {d} il vettore unico recupera il {a}% delle posizioni: la sequenza è abbastanza corta.',
        en: 'With n = {n} and d = {d} the single vector recovers {a}% of the positions: the sequence is short enough.',
      },
    },
    degrading: {
      label: { it: 'Il vettore unico si degrada', en: 'The single vector is degrading' },
      hint: {
        it: 'Con n = {n} e d = {d} il vettore unico recupera il {a}% delle posizioni; l’attenzione il {b}%.',
        en: 'With n = {n} and d = {d} the single vector recovers {a}% of the positions; attention {b}%.',
      },
    },
    broken: {
      label: { it: 'Collo di bottiglia', en: 'Bottleneck' },
      hint: {
        it: 'Con n = {n} e d = {d} il vettore unico recupera solo il {a}% delle posizioni (il caso è 6%); l’attenzione il {b}%.',
        en: 'With n = {n} and d = {d} the single vector recovers only {a}% of the positions (chance is 6%); attention {b}%.',
      },
    },
  } satisfies Record<BottleneckRegime, { label: LangText; hint: LangText }>,
  memoryCost: {
    it: 'Numeri tenuti in memoria: un vettore {s}; attenzione {n} · {d} = {a}.',
    en: 'Numbers kept in memory: one vector {s}; attention {n} · {d} = {a}.',
  },
  rdSingle: { it: 'un vettore', en: 'one vector' },
  rdAttention: { it: 'attenzione', en: 'attention' },

  // ---- medium status ----
  statusSharp: {
    label: { it: 'Peso concentrato', en: 'Concentrated weight' },
    hint: {
      it: 'h{j} prende il {a}% del peso: il contesto c è quasi uguale a quello stato.',
      en: 'h{j} takes {a}% of the weight: the context c is close to that state.',
    },
  },
  statusMixed: {
    label: { it: 'Peso condiviso', en: 'Shared weight' },
    hint: {
      it: 'h{j} è il migliore con il {a}%, ma il contesto c mescola più stati.',
      en: 'h{j} is the best with {a}%, but the context c mixes several states.',
    },
  },
  statusFlat: {
    label: { it: 'Pesi quasi uniformi', en: 'Nearly uniform weights' },
    hint: {
      it: 'Il migliore, h{j}, ha solo il {a}% (l’uniforme sarebbe 25%): c è vicino alla media degli stati.',
      en: 'The best one, h{j}, has only {a}% (uniform would be 25%): c is close to the average of the states.',
    },
  },

  // ---- preview ----
  previewSlider: { it: 'Parola target i', en: 'Target word i' },
  previewHint: {
    it: 'La parola «{y}» guarda soprattutto «{x}» (peso {a}). Sposta il cursore e guarda la riga evidenziata.',
    en: 'The word “{y}” looks mostly at “{x}” (weight {a}). Move the slider and watch the outlined row.',
  },

  // ---- chart descriptions ----
  matrixAria: {
    it: 'Matrice di allineamento α della coppia «{pair}»: {rows} righe (parole target) per {cols} colonne (parole sorgente), pesi tra 0 e 1. {detail}',
    en: 'Alignment matrix α of the pair “{pair}”: {rows} rows (target words) by {cols} columns (source words), weights between 0 and 1. {detail}',
  },
  matrixDetail: {
    it: 'Parola target «{y}»: il peso maggiore è su «{x}» ({a}).',
    en: 'Target word “{y}”: the largest weight is on “{x}” ({a}).',
  },
  matrixDetailNone: { it: 'Nessuna riga calcolata ancora.', en: 'No row computed yet.' },
  scoresAria: {
    it: 'Punteggi e delle parole sorgente per la parola target corrente.',
    en: 'Scores e of the source words for the current target word.',
  },
  weightsAria: {
    it: 'Pesi α delle parole sorgente per la parola target corrente, tra 0 e 1, con somma 1.',
    en: 'Weights α of the source words for the current target word, between 0 and 1, summing to 1.',
  },
  planeAria: {
    it: 'Piano con quattro stati dell’encoder h₁…h₄, lo stato del decoder s = ({sx}, {sy}) e il contesto c = ({cx}, {cy}). Pesi: {weights}. Punteggio {kind}.',
    en: 'Plane with four encoder states h₁…h₄, the decoder state s = ({sx}, {sy}) and the context c = ({cx}, {cy}). Weights: {weights}. {kind} score.',
  },
  kindDot: { it: 'a prodotto scalare', en: 'Dot-product' },
  kindAdditive: { it: 'additivo', en: 'Additive' },
  curveAria: {
    it: 'Grafico della frazione di posizioni recuperate in funzione di n, con d = {d}. A n = {n}: un solo vettore {a}%, attenzione {b}%. Un solo vettore scende da {a1}% con n = 1 a {aN}% con n = {N}; l’attenzione resta a {bN}%.',
    en: 'Chart of the fraction of positions recovered as a function of n, with d = {d}. At n = {n}: one vector {a}%, attention {b}%. One vector falls from {a1}% at n = 1 to {aN}% at n = {N}; attention stays at {bN}%.',
  },
  stripAria: {
    it: 'Una sequenza di {n} parole: il vettore unico ne recupera {a}, l’attenzione {b}.',
    en: 'One sequence of {n} words: the single vector recovers {a}, attention {b}.',
  },

  // ---- legends ----
  legendCell: {
    it: 'Cella della matrice: peso α (viola scuro = 0, giallo = 1)',
    en: 'Matrix cell: weight α (dark purple = 0, yellow = 1)',
  },
  legendRow: { it: 'Contorno: la riga della parola target corrente', en: 'Outline: the row of the current target word' },
  legendScoreBars: {
    it: 'Barre dei punteggi: un valore per parola sorgente, con segno',
    en: 'Score bars: one value per source word, signed',
  },
  legendWeightBars: {
    it: 'Barre dei pesi: un valore per parola sorgente, tra 0 e 1',
    en: 'Weight bars: one value per source word, between 0 and 1',
  },
  legendPoint: {
    it: 'Punto blu: stato dell’encoder hⱼ; più è grande, più peso ha',
    en: 'Blue dot: encoder state hⱼ; the bigger, the more weight it has',
  },
  legendArrow: { it: 'Freccia arancione: stato del decoder s', en: 'Orange arrow: decoder state s' },
  legendContext: { it: 'Rombo verde: contesto c, media pesata degli hⱼ', en: 'Green diamond: context c, weighted average of the hⱼ' },
  legendSingle: { it: 'Linea arancione: un solo vettore di d numeri', en: 'Orange line: one vector of d numbers' },
  legendAttention: { it: 'Linea blu: attenzione su tutti gli n vettori', en: 'Blue line: attention over all n vectors' },
  legendChance: { it: 'Tratteggio: livello del caso, 1/16', en: 'Dashed: chance level, 1/16' },
  legendOk: { it: 'Cella piena verde: posizione recuperata', en: 'Filled green cell: position recovered' },
  legendNo: { it: 'Cella vuota con bordo rosso: posizione sbagliata', en: 'Hollow cell with red border: wrong position' },

  howToReadEasy: {
    it: 'Ogni riga della matrice è una parola target, ogni colonna una parola sorgente: la cella è il peso α con cui il decoder guarda quella parola mentre scrive quella riga. Ogni riga somma a 1. Premi «Un passo» per calcolare una riga alla volta: sotto compaiono i punteggi e (barre con segno) e i pesi α che ne derivano con la softmax. Se la cella più chiara di una riga è più a sinistra di quella della riga prima, l’allineamento si incrocia. Il contesto c è la media degli stati pesata con α.',
    en: 'Every row of the matrix is a target word, every column a source word: the cell is the weight α with which the decoder looks at that word while it writes that row. Every row sums to 1. Press “One step” to compute one row at a time: below you see the scores e (signed bars) and the weights α that the softmax derives from them. If the brightest cell of a row is to the left of the one of the row before, the alignment crosses. The context c is the average of the states weighted by α.',
  },
  howToReadMedium: {
    it: 'Il piano mostra gli stati hⱼ (punti blu) e lo stato del decoder s (freccia arancione dall’origine). Muovi s con i due cursori: i punti si ingrandiscono in proporzione al peso α, e il rombo verde, il contesto c, si sposta verso gli stati che pesano di più. Le barre mostrano i punteggi e e i pesi α. Cambia la funzione di punteggio e confronta; β amplifica o smorza i punteggi prima della softmax.',
    en: 'The plane shows the states hⱼ (blue dots) and the decoder state s (orange arrow from the origin). Move s with the two sliders: the dots grow in proportion to the weight α, and the green diamond, the context c, moves toward the states that weigh the most. The bars show the scores e and the weights α. Change the score function and compare; β amplifies or damps the scores before the softmax.',
  },
  howToReadHard: {
    it: 'Il grafico mostra, per ogni numero n di parole memorizzate, la frazione di posizioni di cui si ritrova la parola giusta. La linea arancione è un solo vettore di d numeri: scende quando n cresce. La linea blu è l’attenzione, che tiene tutti gli n vettori (n·d numeri): resta in alto. Sotto, una sequenza concreta: cella piena = posizione recuperata, cella vuota = sbagliata. Gli errori del vettore unico non sono solo in fondo alla sequenza: sono sparsi.',
    en: 'The chart shows, for every number n of stored words, the fraction of positions whose word is found again. The orange line is one vector of d numbers: it falls as n grows. The blue line is attention, which keeps all n vectors (n·d numbers): it stays high. Below, one concrete sequence: filled cell = position recovered, hollow cell = wrong. The mistakes of the single vector are not only at the end of the sequence: they are scattered.',
  },
} as const;
