import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori', en: 'Values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  dash: { it: '—', en: '—' },

  // ---- Preview ---------------------------------------------------------------------------------------------
  previewBias: { it: 'Bias b', en: 'Bias b' },
  previewHint: {
    it: 'Cinque feature in due dimensioni: è accesa la 1, e il numero vicino a ogni freccia è la sua uscita. Abbassa il bias b e guarda sparire le uscite “fantasma” sulle vicine.',
    en: 'Five features in two dimensions: feature 1 is on, and the number next to each arrow is its output. Lower the bias b and watch the “ghost” outputs on its neighbors disappear.',
  },
  previewAria: {
    it: 'Cinque frecce disposte a pentagono, una per feature, in un piano. È accesa la feature 1. Con bias b = {b} le uscite sono: {outs}.',
    en: 'Five arrows arranged as a pentagon, one per feature, in a plane. Feature 1 is on. With bias b = {b} the outputs are: {outs}.',
  },

  // ---- Easy ------------------------------------------------------------------------------------------------
  arrowsTitle: { it: 'Le feature come frecce', en: 'Features as arrows' },
  arrowsAria: {
    it: 'Cinque frecce in un piano, una per feature (colonne di W), disposizione {preset}. Feature accese: {on}.',
    en: 'Five arrows in a plane, one per feature (columns of W), {preset} arrangement. Features on: {on}.',
  },
  noArrow: { it: 'Senza freccia (colonna nulla): {list}', en: 'No arrow (zero column): {list}' },
  none: { it: 'nessuna', en: 'none' },
  presetLabel: { it: 'Disposizione', en: 'Arrangement' },
  presets: {
    orthogonal: { it: 'Ortogonale', en: 'Orthogonal' },
    antipodal: { it: 'Coppie opposte', en: 'Antipodal pairs' },
    pentagon: { it: 'Pentagono', en: 'Pentagon' },
  },
  featuresLabel: { it: 'Feature accese', en: 'Features on' },
  featureButton: { it: 'Feature {i}', en: 'Feature {i}' },
  strengthLabel: { it: 'Valore delle accese', en: 'Value of those on' },
  biasLabel: { it: 'Bias b', en: 'Bias b' },
  ioTitle: { it: 'Ingresso e uscita', en: 'Input and output' },
  ioCaption: {
    it: 'Barre piene: uscita x′ = ReLU(WᵀWx + b). Contorno tratteggiato: ingresso x.',
    en: 'Solid bars: output x′ = ReLU(WᵀWx + b). Dashed outline: input x.',
  },
  ioAria: {
    it: 'Barre dell’uscita per le cinque feature: {outs}. Ingresso: {ins}.',
    en: 'Output bars for the five features: {outs}. Input: {ins}.',
  },
  gramTitle: { it: 'Matrice di interferenza', en: 'Interference matrix' },
  gramCaption: {
    it: 'La cella (i, j) è il prodotto scalare tra le frecce i e j (la matrice WᵀW): quanto la feature j sporca la i. Sulla diagonale: il quadrato della lunghezza.',
    en: 'Cell (i, j) is the dot product of arrows i and j (the matrix WᵀW): how much feature j contaminates i. On the diagonal: the squared length.',
  },
  gramScale: { it: 'prodotto scalare', en: 'dot product' },
  gramAria: {
    it: 'Mappa di colori 5 per 5 della matrice WᵀW, disposizione {preset}.',
    en: '5 by 5 color map of the matrix WᵀW, {preset} arrangement.',
  },
  neuronTitle: { it: 'Cosa legge un neurone', en: 'What a neuron reads' },
  neuronLabel: { it: 'Neurone', en: 'Neuron' },
  neuronButton: { it: 'Neurone {n}', en: 'Neuron {n}' },
  neuronCaption: {
    it: 'Il neurone {n} è la coordinata {n} di h = Wx: i suoi pesi sono la riga {n} di W. Una barra a destra o a sinistra dello zero indica una feature che lo accende o lo spegne.',
    en: 'Neuron {n} is coordinate {n} of h = Wx: its weights are row {n} of W. A bar to the right or left of zero is a feature that turns it up or down.',
  },
  neuronAria: {
    it: 'Pesi del neurone {n} sulle cinque feature: {w}.',
    en: 'Weights of neuron {n} on the five features: {w}.',
  },
  neuronMono: {
    it: 'Legge {count} feature su 5 (peso almeno 0.2 in valore assoluto): {kind}.',
    en: 'Reads {count} of 5 features (weight at least 0.2 in absolute value): {kind}.',
  },
  monosemantic: { it: 'monosemantico', en: 'monosemantic' },
  polysemantic: { it: 'polisemantico', en: 'polysemantic' },
  silent: { it: 'non legge nulla', en: 'reads nothing' },
  easyHowToRead: {
    it: 'Ogni freccia è la direzione di una feature nel piano (una colonna di W); le frecce spesse sono le feature accese. La mappa a colori è WᵀW: fuori diagonale, un valore diverso da 0 è interferenza. Le barre mostrano l’uscita della rete (pieno) contro l’ingresso (tratteggio): una barra dove l’ingresso è 0 è un fantasma. Il grafico sul neurone mostra la riga di W: più barre non nulle, più feature mescolate (polisemantico).',
    en: 'Each arrow is the direction of a feature in the plane (a column of W); the thick arrows are the features that are on. The color map is WᵀW: off the diagonal, a nonzero value is interference. The bars show the network output (solid) against the input (dashed): a bar where the input is 0 is a ghost. The neuron chart shows a row of W: the more nonzero bars, the more features are mixed up (polysemantic).',
  },
  easyReadoutNote: {
    it: 'Il primo valore è l’errore quadratico tra ingresso e uscita; il secondo è l’uscita più alta tra le feature spente (il fantasma più grande).',
    en: 'The first value is the squared error between input and output; the second is the highest output among the features that are off (the biggest ghost).',
  },
  legend: {
    arrow: { it: 'Freccia: direzione di una feature', en: 'Arrow: direction of a feature' },
    active: { it: 'Freccia spessa: feature accesa', en: 'Thick arrow: feature that is on' },
    circle: { it: 'Cerchio tratteggiato: lunghezza 1', en: 'Dashed circle: length 1' },
    bars: { it: 'Barra piena: uscita della rete', en: 'Solid bar: network output' },
    input: { it: 'Contorno tratteggiato: ingresso', en: 'Dashed outline: input' },
    represented: { it: 'Freccia piena: feature rappresentata', en: 'Solid arrow: represented feature' },
    notRepresented: { it: 'Freccia punteggiata: feature non rappresentata', en: 'Dotted arrow: feature not represented' },
    norm: { it: 'Barra: norma della feature', en: 'Bar: norm of a feature' },
    loss: { it: 'Linea: loss di validazione', en: 'Line: validation loss' },
    trueDir: { it: 'Linea tratteggiata con rombo: direzione vera', en: 'Dashed line with diamond: true direction' },
    learned: { it: 'Freccia: direzione del decoder (latente vivo)', en: 'Arrow: decoder direction (live latent)' },
    recon: { it: 'Linea: errore di ricostruzione', en: 'Line: reconstruction error' },
  },

  // ---- Medium ----------------------------------------------------------------------------------------------
  sparsityLabel: { it: 'Sparsità S', en: 'Sparsity S' },
  decayLabel: { it: 'Decadimento importanza α', en: 'Importance decay α' },
  seedLabel: { it: 'Seme', en: 'Seed' },
  stepHint: {
    it: 'Un passo = 10 aggiornamenti di Adam su mini-batch di 256 esempi (1024 se S > 0.95). Il flusso di dati dipende solo dal seme: stesse impostazioni, stesso risultato.',
    en: 'One step = 10 Adam updates on mini-batches of 256 examples (1024 if S > 0.95). The data stream depends only on the seed: same settings, same result.',
  },
  mediumArrowsAria: {
    it: 'Frecce delle colonne di W dopo {t} aggiornamenti di Adam, S = {s}, α = {a}. Feature rappresentate: {rep}.',
    en: 'Arrows of the columns of W after {t} Adam updates, S = {s}, α = {a}. Represented features: {rep}.',
  },
  normsTitle: { it: 'Norma di ogni feature', en: 'Norm of each feature' },
  normsCaption: {
    it: 'Etichetta: numero della feature e importanza I. Una feature conta come rappresentata se la sua norma è almeno {thr} (soglia scelta qui).',
    en: 'Label: feature number and importance I. A feature counts as represented if its norm is at least {thr} (a threshold chosen here).',
  },
  normsAria: { it: 'Norma di ciascuna feature: {norms}.', en: 'Norm of each feature: {norms}.' },
  lossTitle: { it: 'Loss durante l’addestramento', en: 'Loss during training' },
  lossAxisX: { it: 'aggiornamenti di Adam', en: 'Adam updates' },
  lossAxisY: { it: 'loss', en: 'loss' },
  lossAria: {
    it: 'Grafico della loss di validazione in funzione degli aggiornamenti di Adam, scala logaritmica.',
    en: 'Chart of the validation loss against the Adam updates, logarithmic scale.',
  },
  mediumReadout: {
    updates: { it: 'aggiornamenti', en: 'updates' },
    rep: { it: 'rappr.', en: 'repr.' },
  },
  mediumBadge: {
    two: {
      label: { it: '{n} feature su 5 rappresentate', en: '{n} of 5 features represented' },
      hint: {
        it: 'Come una PCA: restano le più importanti, ortogonali; le altre sono sostituite dalla loro media.',
        en: 'Like a PCA: the most important ones stay, orthogonal; the others are replaced by their mean.',
      },
    },
    pairs: {
      label: { it: '{n} feature su 5 rappresentate', en: '{n} of 5 features represented' },
      hint: {
        it: 'Più feature che dimensioni: alcune stanno su un asse come coppie opposte, e la ReLU ne taglia il segno sbagliato.',
        en: 'More features than dimensions: some share an axis as antipodal pairs, and the ReLU cuts off the wrong sign.',
      },
    },
    all: {
      label: { it: 'Tutte e 5 rappresentate', en: 'All 5 represented' },
      hint: {
        it: 'Superposition: 5 feature in 2 dimensioni, con interferenza filtrata dalla ReLU e dal bias negativo.',
        en: 'Superposition: 5 features in 2 dimensions, with interference filtered by the ReLU and the negative bias.',
      },
    },
  },
  mediumHowToRead: {
    it: 'Le frecce sono le colonne di W: la direzione in cui ogni feature è scritta nel piano a 2 dimensioni (linea tratteggiata del cerchio = lunghezza 1). Una feature con la freccia quasi nulla non è rappresentata. Il grafico della loss mostra l’errore pesato sull’insieme di validazione: scende man mano che le feature vengono apprese, poi si assesta. Le barre sotto riassumono la norma di ogni freccia.',
    en: 'The arrows are the columns of W: the direction in which each feature is written in the 2-dimensional plane (the dashed circle has length 1). A feature whose arrow is nearly zero is not represented. The loss chart shows the weighted error on the validation set: it falls as the features are learned, then levels off. The bars below summarize the norm of each arrow.',
  },

  // ---- Hard ------------------------------------------------------------------------------------------------
  kLabel: { it: 'Latenti k', en: 'Latents k' },
  lambdaLabel: { it: 'Penalità λ (scala log)', en: 'Penalty λ (log scale)' },
  hardStepHint: {
    it: 'Un passo = 10 aggiornamenti di Adam su mini-batch di 256 vettori nascosti. I dati hanno sparsità 0.95: in media 0.25 feature accese su 5.',
    en: 'One step = 10 Adam updates on mini-batches of 256 hidden vectors. The data have sparsity 0.95: on average 0.25 features on out of 5.',
  },
  hardArrowsTitle: { it: 'Direzioni vere e apprese', en: 'True and learned directions' },
  hardArrowsAria: {
    it: 'Cinque direzioni vere (tratteggiate) e le direzioni del decoder dei latenti vivi dopo {t} aggiornamenti. Ritrovate: {rec} su 5.',
    en: 'Five true directions (dashed) and the decoder directions of the live latents after {t} updates. Recovered: {rec} out of 5.',
  },
  cosTitle: { it: 'Coseno decoder – feature vere', en: 'Cosine decoder – true features' },
  cosCaption: {
    it: 'Una riga per latente, una colonna per feature vera. Una riga vuota è un latente morto (non si accende mai). Una feature è ritrovata se una riga ha coseno almeno {thr}.',
    en: 'One row per latent, one column per true feature. An empty row is a dead latent (it never fires). A feature is recovered if some row has cosine at least {thr}.',
  },
  cosColCaption: { it: 'feature vera', en: 'true feature' },
  cosScale: { it: 'coseno', en: 'cosine' },
  cosAria: {
    it: 'Mappa di colori dei coseni tra le direzioni del decoder di {k} latenti e le 5 feature vere. Ritrovate: {rec}; morti: {dead}.',
    en: 'Color map of the cosines between the decoder directions of {k} latents and the 5 true features. Recovered: {rec}; dead: {dead}.',
  },
  hardLossTitle: { it: 'Errore di ricostruzione', en: 'Reconstruction error' },
  hardLossAxisY: { it: 'errore', en: 'error' },
  hardLossAria: {
    it: 'Grafico dell’errore quadratico medio di ricostruzione sul validation in funzione degli aggiornamenti, scala logaritmica.',
    en: 'Chart of the mean squared reconstruction error on the validation set against the updates, logarithmic scale.',
  },
  hardReadout: {
    updates: { it: 'aggiornamenti', en: 'updates' },
    recovered: { it: 'ritrovate', en: 'found' },
    dead: { it: 'morti', en: 'dead' },
  },
  hardReadoutNote: {
    it: 't: aggiornamenti di Adam. Trovate: direzioni vere ritrovate. Morti: latenti che non si accendono mai. L0: quanti latenti si accendono in media. MSE: errore quadratico medio su h.',
    en: 't: Adam updates. Found: true directions recovered. Dead: latents that never fire. L0: how many latents fire on average. MSE: mean squared error on h.',
  },
  hardBadge: {
    ok: {
      label: { it: 'Tutte e 5 le direzioni ritrovate', en: 'All 5 directions found' },
      hint: {
        it: 'Il λ bilancia bene sparsità e fedeltà: i latenti vivi sono quasi tutti allineati a una feature vera.',
        en: 'λ balances sparsity and fidelity well: the live latents are almost all aligned with a true feature.',
      },
    },
    few: {
      label: { it: 'Meno latenti che feature', en: 'Fewer latents than features' },
      hint: {
        it: 'Con k < 5 al massimo k direzioni possono essere ritrovate: le altre restano mescolate.',
        en: 'With k < 5 at most k directions can be found: the others stay mixed up.',
      },
    },
    redundant: {
      label: { it: 'Penalità troppo debole', en: 'Penalty too weak' },
      hint: {
        it: 'L0 è molto sopra il valore vero: più latenti si accendono insieme e si dividono le feature, quindi le direzioni non sono pulite.',
        en: 'L0 is well above the true value: several latents fire together and split the features, so the directions are not clean.',
      },
    },
    shrunk: {
      label: { it: 'Penalità troppo forte', en: 'Penalty too strong' },
      hint: {
        it: 'Accendersi costa troppo: i latenti si spengono e alcune feature vengono perse; l’errore di ricostruzione sale.',
        en: 'Firing costs too much: the latents turn off and some features are lost; the reconstruction error rises.',
      },
    },
  },
  hardHowToRead: {
    it: 'Le linee tratteggiate con i rombi sono le 5 direzioni vere; le frecce piene sono i decoder dei latenti ancora vivi: dove coincidono, la feature è ritrovata. La mappa dei coseni dice lo stesso in numeri. L0 è quanti latenti si accendono in media (il valore vero è 0.25), l’errore è la ricostruzione di h. Alza λ per rendere i codici più sparsi: troppo e i latenti muoiono, troppo poco e si dividono le feature.',
    en: 'The dashed lines with diamonds are the 5 true directions; the solid arrows are the decoders of the latents that are still alive: where they coincide, the feature is found. The cosine map says the same in numbers. L0 is how many latents fire on average (the true value is 0.25), the error is the reconstruction of h. Raise λ to make the codes sparser: too much and the latents die, too little and they split the features.',
  },
} as const;

export function presetName(lang: Lang, id: keyof typeof strings.presets): string {
  return strings.presets[id][lang];
}
