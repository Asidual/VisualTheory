import type { Lang, LangText } from '../../i18n';
import type { StageKind } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Names of the stages: short (slider, diagram) and long (descriptions). `{b}` is the block number. */
export const stageNames: Record<StageKind, { short: LangText; long: LangText }> = {
  embed: {
    short: { it: 'Embedding', en: 'Embedding' },
    long: { it: 'Embedding + posizione', en: 'Embedding + position' },
  },
  ln1: {
    short: { it: 'LayerNorm', en: 'LayerNorm' },
    long: { it: 'Prima LayerNorm', en: 'First LayerNorm' },
  },
  attn: {
    short: { it: 'Attenzione', en: 'Attention' },
    long: { it: 'Attenzione multi-testa mascherata', en: 'Masked multi-head attention' },
  },
  res1: {
    short: { it: 'Somma', en: 'Sum' },
    long: { it: 'Somma residua dopo l’attenzione', en: 'Residual sum after the attention' },
  },
  ln2: {
    short: { it: 'LayerNorm', en: 'LayerNorm' },
    long: { it: 'Seconda LayerNorm', en: 'Second LayerNorm' },
  },
  mlp: {
    short: { it: 'MLP', en: 'MLP' },
    long: { it: 'MLP (d → 4d → d, GELU)', en: 'MLP (d → 4d → d, GELU)' },
  },
  res2: {
    short: { it: 'Somma', en: 'Sum' },
    long: { it: 'Somma residua dopo l’MLP', en: 'Residual sum after the MLP' },
  },
  lnf: {
    short: { it: 'LayerNorm finale', en: 'Final LayerNorm' },
    long: { it: 'LayerNorm finale', en: 'Final LayerNorm' },
  },
  out: {
    short: { it: 'Output', en: 'Output' },
    long: { it: 'Unembedding + softmax', en: 'Unembedding + softmax' },
  },
};

/** What each stage does, shown in the status box. */
export const stageHints: Record<StageKind, LangText> = {
  embed: {
    it: 'Ogni token diventa un vettore: il suo embedding più il codice sinusoidale della posizione. È l’inizio del flusso residuo.',
    en: 'Each token becomes a vector: its embedding plus the sinusoidal code of its position. This is the start of the residual stream.',
  },
  ln1: {
    it: 'Una copia normalizzata del flusso (media 0, deviazione standard 1 sulle componenti) va all’attenzione. Il flusso non viene toccato.',
    en: 'A normalized copy of the stream (mean 0, standard deviation 1 over the components) goes to the attention. The stream itself is not touched.',
  },
  attn: {
    it: 'L’attenzione legge le copie normalizzate del token e dei precedenti (maschera causale) e restituisce un vettore da sommare al flusso.',
    en: 'The attention reads the normalized copies of the token and the earlier ones (causal mask) and returns a vector to add to the stream.',
  },
  res1: {
    it: 'Il flusso si aggiorna con una somma: flusso precedente più risultato dell’attenzione. Niente viene riscalato.',
    en: 'The stream is updated by a sum: previous stream plus the attention result. Nothing is rescaled.',
  },
  ln2: {
    it: 'Una seconda copia normalizzata del flusso va all’MLP. Anche qui il flusso resta com’è.',
    en: 'A second normalized copy of the stream goes to the MLP. Here too the stream stays as it is.',
  },
  mlp: {
    it: 'L’MLP lavora su ogni token da solo (d → 4d → d con GELU) e restituisce un vettore da sommare al flusso.',
    en: 'The MLP works on each token on its own (d → 4d → d with GELU) and returns a vector to add to the stream.',
  },
  res2: {
    it: 'Fine del blocco: il flusso è la somma di quello di prima più il risultato dell’MLP. È l’ingresso del blocco successivo.',
    en: 'End of the block: the stream is the previous one plus the MLP result. It is the input of the next block.',
  },
  lnf: {
    it: 'L’ultima LayerNorm normalizza il flusso prima dello strato di uscita.',
    en: 'The last LayerNorm normalizes the stream before the output layer.',
  },
  out: {
    it: 'Il vettore è confrontato con l’embedding di ogni parola (pesi condivisi) e una softmax dà le probabilità della parola successiva. Con pesi casuali i numeri non significano nulla; come scegliere dalla distribuzione è il tema della lezione 7.5.',
    en: 'The vector is compared with the embedding of every word (shared weights) and a softmax gives the probabilities of the next word. With random weights the numbers mean nothing; how to pick from the distribution is the topic of lesson 7.5.',
  },
};

/** Variants of the attention stage when the causal mask is switched off. */
const attnOpen = {
  long: { it: 'Attenzione multi-testa', en: 'Multi-head attention' } as LangText,
  hint: {
    it: 'L’attenzione legge le copie normalizzate di tutti i token, anche dei successivi (nessuna maschera), e restituisce un vettore da sommare al flusso.',
    en: 'The attention reads the normalized copies of all the tokens, the later ones too (no mask), and returns a vector to add to the stream.',
  } as LangText,
};

/** Long name of a stage; the attention loses the word “masked” when the causal mask is off. */
export function stageLongName(kind: StageKind, lang: Lang, masked = true): string {
  return kind === 'attn' && !masked ? attnOpen.long[lang] : stageNames[kind].long[lang];
}

/** Hint of a stage, aware of the mask. */
export function stageHint(kind: StageKind, masked = true): LangText {
  return kind === 'attn' && !masked ? attnOpen.hint : stageHints[kind];
}

/** Name of a stage on the slider: the two LayerNorms and the two sums get distinct names (the slider is read aloud). */
const sliderNames: Partial<Record<StageKind, LangText>> = {
  ln1: { it: 'LayerNorm → attenzione', en: 'LayerNorm → attention' },
  ln2: { it: 'LayerNorm → MLP', en: 'LayerNorm → MLP' },
  res1: { it: 'Somma + attenzione', en: 'Sum + attention' },
  res2: { it: 'Somma + MLP', en: 'Sum + MLP' },
};
export function stageSliderName(kind: StageKind, lang: Lang): string {
  return (sliderNames[kind] ?? stageNames[kind].short)[lang];
}

/** Counts of the causal-mask status, with the right singular/plural form (“1 diverso”, “3 diversi”). */
export function editCounts(lang: Lang, identical: number, changed: number): { identical: string; changed: string } {
  return lang === 'it'
    ? {
        identical: `${identical} token con vettori identici`,
        changed: changed === 1 ? '1 diverso' : `${changed} diversi`,
      }
    : {
        identical: identical === 1 ? '1 token with identical vectors' : `${identical} tokens with identical vectors`,
        changed: `${changed} different`,
      };
}

export const strings = {
  // Titles and controls
  tokensTitle: { it: 'Frase: scegli il token da seguire', en: 'Sentence: pick the token to follow' },
  tokensAria: { it: 'Token della frase', en: 'Tokens of the sentence' },
  stageSlider: { it: 'Stadio', en: 'Stage' },
  stagePrev: { it: 'Precedente', en: 'Previous' },
  stageNext: { it: 'Successivo', en: 'Next' },
  stagePrevAria: { it: 'Stadio precedente', en: 'Previous stage' },
  stageNextAria: { it: 'Stadio successivo', en: 'Next stage' },
  stageCount: { it: 'Stadio {k} di {n}', en: 'Stage {k} of {n}' },
  blockWord: { it: 'Blocco', en: 'Block' },
  diagramTitle: { it: 'Il blocco, stadio per stadio', en: 'The block, stage by stage' },
  vectorTitle: { it: 'Il vettore a questo stadio', en: 'The vector at this stage' },
  readoutTitle: { it: 'Misure a questo stadio', en: 'Measures at this stage' },
  controlsTitle: { it: 'Modifica la frase', en: 'Edit the sentence' },
  editLabel: { it: 'Sostituisci «{token}» con…', en: 'Replace “{token}” with…' },
  maskOn: { it: 'Maschera causale: attiva', en: 'Causal mask: on' },
  maskOff: { it: 'Maschera causale: spenta', en: 'Causal mask: off' },
  maskTitle: { it: 'Matrice di attenzione', en: 'Attention matrix' },
  maskCaption: { it: 'Blocco {l}, testa {h}: riga = chi guarda, colonna = chi è guardato', en: 'Block {l}, head {h}: row = who looks, column = who is looked at' },
  headWord: { it: 'Testa', en: 'Head' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  deltaTitle: { it: 'Differenza dalla frase originale', en: 'Difference from the original sentence' },
  deltaLabel: { it: 'Δ {value}', en: 'Δ {value}' },
  originalSentence: { it: 'Frase originale', en: 'Original sentence' },
  // Status of the causal-mask scenario
  editStatus: {
    original: {
      label: { it: 'Frase originale', en: 'Original sentence' },
      hint: {
        it: 'Sostituisci una parola: sotto ogni token vedi di quanto sono cambiati i suoi vettori (Δ).',
        en: 'Replace a word: under each token you see how much its vectors changed (Δ).',
      },
    },
    causal: {
      label: { it: 'Maschera causale: i token prima della modifica non cambiano', en: 'Causal mask: the tokens before the edit do not change' },
      hint: {
        it: '{identical} in ogni stadio (Δ = 0), {changed} dall’originale.',
        en: '{identical} at every stage (Δ = 0), {changed} from the original.',
      },
    },
    leak: {
      label: { it: 'Senza maschera: anche i token precedenti cambiano', en: 'Without the mask: the earlier tokens change too' },
      hint: {
        it: 'Ogni token legge anche i successivi, quindi {count} token su 5 sono diversi dall’originale, anche quelli prima della modifica.',
        en: 'Every token also reads the later ones, so {count} tokens out of 5 differ from the original, including those before the edit.',
      },
    },
  },
  // Readout labels are TeX in Lab.tsx; the stage column of the diagram is described here
  streamLabel: { it: 'Flusso', en: 'Stream' },
  // Parameter panel
  countTitle: { it: 'Parametri di un blocco', en: 'Parameters of one block' },
  presetToy: { it: 'Giocattolo', en: 'Toy model' },
  presetGpt2: { it: 'GPT-2 small', en: 'GPT-2 small' },
  presetLabel: { it: 'Modello', en: 'Model' },
  dModel: { it: 'Dimensione d del modello', en: 'Model dimension d' },
  blocksLabel: { it: 'Numero di blocchi', en: 'Number of blocks' },
  biasOn: { it: 'Bias: sì', en: 'Biases: yes' },
  biasOff: { it: 'Bias: no', en: 'Biases: no' },
  formulaWith: { it: '12d² + 13d', en: '12d² + 13d' },
  formulaWithout: { it: '12d² + 2d', en: '12d² + 2d' },
  partAttention: { it: 'Attenzione', en: 'Attention' },
  partMlp: { it: 'MLP', en: 'MLP' },
  partNorm: { it: 'LayerNorm', en: 'LayerNorm' },
  partBlocks: { it: 'Blocchi', en: 'Blocks' },
  partOutside: { it: 'Embedding e resto', en: 'Embedding and rest' },
  blockSplitTitle: { it: 'Dove stanno i parametri di un blocco', en: 'Where the parameters of a block live' },
  modelSplitTitle: { it: 'Tabella di embedding contro blocchi', en: 'Embedding table versus blocks' },
  splitAria: { it: 'Ripartizione dei parametri: {parts}', en: 'Split of the parameters: {parts}' },
  vocabNote: {
    toy: {
      it: 'Modello giocattolo: 7 parole, posizioni sinusoidali (nessun parametro).',
      en: 'Toy model: 7 words, sinusoidal positions (no parameters).',
    },
    gpt2: {
      it: 'GPT-2 small: 50.257 token, 1.024 posizioni apprese. La matrice di embedding è condivisa con lo strato di uscita e conta una volta sola.',
      en: 'GPT-2 small: 50,257 tokens, 1,024 learned positions. The embedding matrix is shared with the output layer and counted once.',
    },
  },
  countStatus: {
    it: 'Parametri di un blocco: MLP {mlp}%, attenzione {attn}%, LayerNorm {ln}%.',
    en: 'Parameters of a block: MLP {mlp}%, attention {attn}%, LayerNorm {ln}%.',
  },
  // Rows of the readout in the counting scenario (words inside TeX 	ext{})
  countRows: {
    block: { it: 'blocco', en: 'block' },
    attention: { it: 'attenzione', en: 'attention' },
    mlp: { it: 'MLP', en: 'MLP' },
    norm: { it: 'LayerNorm', en: 'LayerNorm' },
    embedding: { it: 'embedding', en: 'embedding' },
    total: { it: 'totale', en: 'total' },
    mlpShare: { it: 'MLP in un blocco', en: 'MLP in a block' },
    embedShare: { it: 'embedding sul totale', en: 'embedding of total' },
  },
  // Chart captions
  barsAxisComponent: { it: 'componente', en: 'component' },
  barsAxisWord: { it: 'parola successiva', en: 'next word' },
  // Aria labels
  diagramAria: {
    it: 'Diagramma del blocco Transformer. Stadio {k} di {n}: {name}.',
    en: 'Diagram of the Transformer block. Stage {k} of {n}: {name}.',
  },
  diagramGroupAria: {
    it: 'Stadi del blocco (frecce per spostarsi)',
    en: 'Stages of the block (arrow keys to move)',
  },
  barsAria: {
    it: 'Vettore di «{token}» allo stadio «{name}»: {values}.',
    en: 'Vector of “{token}” at the stage “{name}”: {values}.',
  },
  probsAria: {
    it: 'Probabilità della parola successiva dopo «{token}»: {values}.',
    en: 'Probabilities of the next word after “{token}”: {values}.',
  },
  matrixAria: {
    it: 'Matrice di attenzione {n} per {n}, blocco {l}, testa {h}. La riga di «{token}» guarda soprattutto «{top}» ({max}). {masked}',
    en: 'Attention matrix {n} by {n}, block {l}, head {h}. The row of “{token}” looks mostly at “{top}” ({max}). {masked}',
  },
  matrixMasked: {
    it: 'Le celle sopra la diagonale sono mascherate (−∞): peso 0.',
    en: 'The cells above the diagonal are masked (−∞): weight 0.',
  },
  matrixOpen: {
    it: 'Senza maschera: ogni riga è una distribuzione su tutti i token.',
    en: 'No mask: every row is a distribution over all the tokens.',
  },
  previewHint: {
    it: 'Muovi lo stadio: il vettore di «gatto» attraversa un blocco. Le barre vuote sono il flusso di prima.',
    en: 'Move the stage: the vector of “cat” goes through one block. The empty bars are the stream before.',
  },
  // Legend
  legendStream: { it: 'Flusso residuo (linea verticale)', en: 'Residual stream (vertical line)' },
  legendNorm: { it: 'LayerNorm (legge una copia)', en: 'LayerNorm (reads a copy)' },
  legendAttention: { it: 'Attenzione mascherata', en: 'Masked attention' },
  legendAttentionOpen: { it: 'Attenzione', en: 'Attention' },
  legendMlp: { it: 'MLP', en: 'MLP' },
  legendSum: { it: 'Somma al flusso (⊕)', en: 'Sum into the stream (⊕)' },
  legendSelected: { it: 'Stadio mostrato', en: 'Stage shown' },
  legendBar: { it: 'Vettore a questo stadio', en: 'Vector at this stage' },
  legendGhost: { it: 'Flusso prima di questo stadio (contorno)', en: 'Stream before this stage (outline)' },
  legendLow: { it: 'Attenzione bassa', en: 'Low attention' },
  legendHigh: { it: 'Attenzione alta', en: 'High attention' },
  legendMasked: { it: 'Cella mascherata (−∞)', en: 'Masked cell (−∞)' },
  legendAttentionPart: { it: 'Attenzione (parametri)', en: 'Attention (parameters)' },
  legendMlpPart: { it: 'MLP (parametri)', en: 'MLP (parameters)' },
  legendNormPart: { it: 'LayerNorm (parametri)', en: 'LayerNorm (parameters)' },
  legendBlocksPart: { it: 'Blocchi (parametri)', en: 'Blocks (parameters)' },
  legendOutsidePart: { it: 'Embedding e resto (parametri)', en: 'Embedding and rest (parameters)' },
  howToRead: {
    it: 'Il diagramma va dall’alto in basso. La linea verticale è il flusso residuo: ogni sottostrato (attenzione, MLP) legge una copia normalizzata del flusso, calcola un vettore e lo somma al flusso nel cerchio ⊕. Clicca uno stadio, oppure usa il cursore o i pulsanti, per vedere il vettore del token scelto in quel punto: le barre sono le sue 8 componenti (le barre vuote, in alcuni stadi, sono il flusso di prima). Nelle misure, ‖v‖ è la norma del vettore mostrato, μ e σ la sua media e deviazione standard sulle componenti, ‖x‖ la norma del flusso residuo e ‖F‖/‖x‖ il rapporto tra ciò che scrive un sottostrato e il flusso. Nella matrice di attenzione la riga è chi guarda e la colonna chi è guardato: le celle sopra la diagonale sono mascherate e hanno peso 0. I pesi sono casuali: conta il percorso dei dati, non il significato.',
    en: 'The diagram runs from top to bottom. The vertical line is the residual stream: each sublayer (attention, MLP) reads a normalized copy of the stream, computes a vector and adds it back to the stream in the ⊕ circle. Click a stage, or use the slider or the buttons, to see the chosen token’s vector at that point: the bars are its 8 components (at some stages the empty bars are the stream before). In the measures, ‖v‖ is the norm of the vector shown, μ and σ its mean and standard deviation over the components, ‖x‖ the norm of the residual stream and ‖F‖/‖x‖ the ratio between what a sublayer writes and the stream. In the attention matrix the row is who looks and the column is who is looked at: the cells above the diagonal are masked and have weight 0. The weights are random: what matters is the data flow, not the meaning.',
  },
  howToReadCount: {
    it: 'Scegli un modello (o cambia d e il numero di blocchi) e leggi come si dividono i parametri. Le due barre mostrano la ripartizione dentro un blocco e quella tra blocchi e tabella di embedding. Il conteggio è fatto con la formula; per il modello giocattolo coincide con i numeri davvero presenti nei pesi del laboratorio.',
    en: 'Choose a model (or change d and the number of blocks) and read how the parameters are split. The two bars show the split inside a block and between the blocks and the embedding table. The count uses the formula; for the toy model it matches the numbers actually stored in the weights of the lab.',
  },
} as const;
