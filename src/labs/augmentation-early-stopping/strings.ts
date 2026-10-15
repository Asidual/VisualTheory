import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // ---- Augmentation view: controls --------------------------------------------------------------------------------
  augTitle: { it: 'Copie aumentate di una cifra', en: 'Augmented copies of a digit' },
  rotationLabel: { it: 'Rotazione massima ±', en: 'Maximum rotation ±' },
  shiftLabel: { it: 'Spostamento massimo ±', en: 'Maximum shift ±' },
  scaleLabel: { it: 'Zoom massimo ±', en: 'Maximum zoom ±' },
  noiseLabel: { it: 'Rumore sui pixel σ', en: 'Pixel noise σ' },
  cutoutLabel: { it: 'Lato del cutout', en: 'Cutout side' },
  degrees: { it: '{v}°', en: '{v}°' },
  pixelsUnit: { it: '{v} px', en: '{v} px' },
  percent: { it: '{v}%', en: '{v}%' },
  flipLabel: { it: 'Specchio sinistra-destra', en: 'Left-right mirror' },
  halfTurnLabel: { it: 'Sottosopra (mezzo giro)', en: 'Upside down (half turn)' },
  on: { it: 'Acceso', en: 'On' },
  off: { it: 'Spento', en: 'Off' },
  flipNote: {
    it: 'Con lo specchio acceso circa metà delle copie viene riflessa; vale lo stesso per il sottosopra.',
    en: 'With the mirror on, about half of the copies are mirrored; the same holds for upside down.',
  },
  pickerLabel: { it: 'Cifra', en: 'Digit' },
  pickClass: { it: 'Cifra {c}', en: 'Digit {c}' },
  nextExample: { it: 'Altro esempio ({k}/{n})', en: 'Another example ({k}/{n})' },
  drawAgain: { it: 'Estrai di nuovo (n. {seed})', en: 'Draw again (no. {seed})' },
  originalCaption: { it: 'Originale: cifra {c}', en: 'Original: digit {c}' },
  originalAria: { it: 'Cifra originale, un {c}', en: 'Original digit, a {c}' },
  gridAria: {
    it: 'Dodici copie aumentate di un {c}. {kept} mantengono l’etichetta, {swapped} diventano un’altra cifra, {lost} non sono più cifre valide.',
    en: 'Twelve augmented copies of a {c}. {kept} keep the label, {swapped} become another digit, {lost} are no longer valid digits.',
  },
  copyAria: { it: 'Copia {i}: {what}', en: 'Copy {i}: {what}' },
  marks: {
    same: { it: '✓', en: '✓' },
    swap: { it: '→ {d}', en: '→ {d}' },
    lost: { it: '✗', en: '✗' },
  },
  whatSame: { it: 'resta un {c}', en: 'still a {c}' },
  whatSwap: { it: 'diventa un {d}', en: 'becomes a {d}' },
  whyLost: {
    mirror: { it: 'riflessa: non è più una cifra', en: 'mirrored: not a digit any more' },
    tilt: { it: 'troppo inclinata', en: 'tilted too far' },
    upside: { it: 'sottosopra: non è più una cifra', en: 'upside down: not a digit any more' },
    ink: { it: 'troppo inchiostro perso', en: 'too much ink lost' },
  },
  loadingDigits: { it: 'Caricamento delle cifre…', en: 'Loading the digits…' },
  digitsError: { it: 'Non riesco a caricare le cifre (data/vae/digits.json).', en: 'Could not load the digits (data/vae/digits.json).' },
  retry: { it: 'Riprova', en: 'Try again' },
  rulesNote: {
    it: 'Il segno sotto ogni copia applica le regole della lezione, non un classificatore: sono le regole che decide una persona che sa cos’è una cifra. Specchio: restano valide solo 0, 1 e 8. Rotazione: fino a ±30° la cifra resta dritta; vicino al mezzo giro 0, 1 e 8 restano uguali, 6 e 9 si scambiano, le altre non sono più cifre; nel mezzo la cifra è sdraiata. Inchiostro: sotto il 70% la cifra è tagliata.',
    en: 'The mark under every copy applies the rules of the lesson, not a classifier: they are the rules a person who knows what a digit is would decide. Mirror: only 0, 1 and 8 stay valid. Rotation: up to ±30° the digit stays upright; near a half turn 0, 1 and 8 look the same, 6 and 9 swap, the others are no longer digits; in between the digit lies on its side. Ink: below 70% the digit is cropped.',
  },

  // ---- Augmentation view: readout, badge, legend --------------------------------------------------------------------
  augReadoutTitle: { it: 'Impostazioni e esito', en: 'Settings and outcome' },
  augReadoutLabels: {
    rotation: { it: String.raw`\text{rotaz.}\ \pm`, en: String.raw`\text{rotation}\ \pm` },
    shift: { it: String.raw`\text{spost.}\ \pm`, en: String.raw`\text{shift}\ \pm` },
    scale: { it: String.raw`\text{zoom}\ \pm`, en: String.raw`\text{zoom}\ \pm` },
    noise: { it: String.raw`\sigma\ \text{pixel}`, en: String.raw`\sigma\ \text{pixel}` },
    cutout: { it: String.raw`\text{cutout}`, en: String.raw`\text{cutout}` },
    kept: { it: String.raw`\text{etichetta ok}`, en: String.raw`\text{label kept}` },
    swapped: { it: String.raw`\text{altra cifra}`, en: String.raw`\text{swapped}` },
    lost: { it: String.raw`\text{non valide}`, en: String.raw`\text{invalid}` },
  },
  augReadoutNote: {
    it: 'Su 12 copie: «etichetta ok» = ancora la stessa cifra; «altra cifra» = diventata un’altra cifra (6 ↔ 9); «non valide» = non è più una cifra o ha perso troppo inchiostro.',
    en: 'Out of 12 copies: “label kept” = still the same digit; “swapped” = became another digit (6 ↔ 9); “invalid” = no longer a digit or lost too much ink.',
  },
  augBadge: {
    all: {
      label: { it: 'Tutte le copie valide', en: 'Every copy is valid' },
      hint: {
        it: 'Con queste impostazioni le 12 copie mantengono l’etichetta: sono trasformazioni che l’attività consente.',
        en: 'With these settings the 12 copies keep the label: these are transformations the task allows.',
      },
    },
    some: {
      label: { it: 'Qualche copia cambia etichetta', en: 'Some copies change label' },
      hint: {
        it: '{bad} copie su 12 hanno cambiato cifra o non sono più cifre: darle alla rete con l’etichetta originale sarebbe insegnarle il falso.',
        en: '{bad} of 12 copies changed digit or are no longer digits: feeding them to the network with the original label would teach it something false.',
      },
    },
    most: {
      label: { it: 'La maggior parte è sbagliata', en: 'Most copies are wrong' },
      hint: {
        it: '{bad} copie su 12 non hanno più l’etichetta giusta: questa trasformazione non è un’invarianza della classificazione di cifre.',
        en: '{bad} of 12 copies no longer have the right label: this transformation is not an invariance of digit classification.',
      },
    },
  },
  augLegend: {
    same: { it: 'la copia mantiene l’etichetta', en: 'the copy keeps the label' },
    swap: { it: 'n: è diventata un’altra cifra', en: 'n: it became another digit' },
    lost: { it: 'non è più una cifra valida', en: 'it is no longer a valid digit' },
  },
  augHowToRead: {
    it: 'In alto la cifra originale (10 esempi per cifra, dal test set MNIST), sotto 12 copie ottenute con trasformazioni casuali dentro i limiti degli slider. Ogni copia ha un segno: ✓ se l’etichetta è ancora giusta, → n se la cifra si è scambiata con un’altra, ✗ se non è più una cifra valida. «Estrai di nuovo» pesca altre 12 copie con lo stesso schema; gli slider riscalano gli stessi numeri casuali, quindi una copia cambia in modo continuo. L’idea: una trasformazione è un’aumentazione valida solo se non cambia la risposta giusta.',
    en: 'At the top the original digit (10 examples per digit, from the MNIST test set), below 12 copies made with random transformations within the limits of the sliders. Every copy has a mark: ✓ if the label is still right, → n if the digit swapped with another one, ✗ if it is no longer a valid digit. “Draw again” picks another 12 copies with the same recipe; the sliders rescale the same random numbers, so a copy changes continuously. The idea: a transformation is a valid augmentation only if it does not change the right answer.',
  },
  augCredit: {
    it: 'Cifre: MNIST (LeCun, Cortes, Burges), set di test.',
    en: 'Digits: MNIST (LeCun, Cortes, Burges), test set.',
  },

  // ---- Early stopping view: controls --------------------------------------------------------------------------------
  patienceLabel: { it: 'Pazienza (epoche senza miglioramento)', en: 'Patience (epochs without improvement)' },
  minDeltaLabel: { it: 'Soglia di miglioramento Δ', en: 'Improvement threshold Δ' },
  sigmaLabel: { it: 'Rumore sugli ingressi σₓ', en: 'Input noise σₓ' },
  copiesLabel: { it: 'Copie rumorose per punto k', en: 'Noisy copies per point k' },
  etaLabel: { it: 'Learning rate η', en: 'Learning rate η' },
  epochSlider: { it: 'Epoca t', en: 'Epoch t' },
  playerTitle: { it: 'Addestramento epoca per epoca', en: 'Training epoch by epoch' },
  jitterNote: {
    it: 'Ogni punto di addestramento ottiene k copie con l’ingresso x spostato da un rumore gaussiano di deviazione σₓ (la y resta uguale). Con k = 0 non c’è aumentazione.',
    en: 'Every training point gets k copies with the input x moved by Gaussian noise of standard deviation σₓ (the y stays the same). With k = 0 there is no augmentation.',
  },

  // ---- Early stopping view: charts -----------------------------------------------------------------------------------
  lossTitle: { it: 'Loss di addestramento e di validazione', en: 'Training and validation loss' },
  fitTitle: { it: 'Curva imparata e dati', en: 'Learned curve and data' },
  lossAxisX: { it: 'epoca', en: 'epoch' },
  lossAxisY: { it: 'loss (MSE)', en: 'loss (MSE)' },
  noiseFloorLabel: { it: 'σ²', en: 'σ²' },
  bestLabel: { it: 'migliore', en: 'best' },
  stopLabel: { it: 'stop', en: 'stop' },
  lossAria: {
    it: 'Curve di loss per epoca. Epoca {t}: addestramento {train}, validazione {val}. {outcome}',
    en: 'Loss curves by epoch. Epoch {t}: training {train}, validation {val}. {outcome}',
  },
  lossAriaStopped: {
    it: 'Il training si ferma all’epoca {stop}; si ripristinano i pesi dell’epoca {best}.',
    en: 'Training stops at epoch {stop}; the weights of epoch {best} are restored.',
  },
  lossAriaNotStopped: {
    it: 'Il training non si è fermato entro l’epoca {stop}; il migliore è l’epoca {best}.',
    en: 'Training did not stop by epoch {stop}; the best one is epoch {best}.',
  },
  lossAriaRunning: { it: 'Il training è in corso; il migliore finora è l’epoca {best}.', en: 'Training is running; the best so far is epoch {best}.' },
  lossAriaStart: { it: 'Il training non è ancora iniziato.', en: 'Training has not started yet.' },
  fitAria: {
    it: 'Polinomio all’epoca {t}. {restored}',
    en: 'Polynomial at epoch {t}. {restored}',
  },
  fitAriaRestored: { it: 'La linea tratteggiata è l’epoca {best}, la migliore finora.', en: 'The dashed line is epoch {best}, the best so far.' },
  fitAriaNone: { it: 'Nessuna epoca migliore ancora.', en: 'No best epoch yet.' },
  clipNote: {
    it: 'La curva esce dal riquadro: un polinomio di grado 11 che segue il rumore oscilla molto tra un punto e l’altro.',
    en: 'The curve leaves the frame: a degree-11 polynomial that follows the noise swings wildly between points.',
  },

  // ---- Early stopping view: readout and badge ------------------------------------------------------------------------
  readoutTitle: { it: 'Valori all’epoca corrente', en: 'Values at the current epoch' },
  readoutLabels: {
    epoch: { it: String.raw`t`, en: String.raw`t` },
    train: { it: String.raw`\mathcal{L}_{\mathrm{train}}`, en: String.raw`\mathcal{L}_{\mathrm{train}}` },
    val: { it: String.raw`\mathcal{L}_{\mathrm{val}}`, en: String.raw`\mathcal{L}_{\mathrm{val}}` },
    best: { it: String.raw`t^{*}`, en: String.raw`t^{*}` },
    wait: { it: String.raw`\text{attesa}`, en: String.raw`\text{wait}` },
    valBest: { it: String.raw`\mathcal{L}_{\mathrm{val}}(t^{*})`, en: String.raw`\mathcal{L}_{\mathrm{val}}(t^{*})` },
    valEnd: { it: String.raw`\mathcal{L}_{\mathrm{val}}(500)`, en: String.raw`\mathcal{L}_{\mathrm{val}}(500)` },
  },
  readoutNote: {
    it: 't: epoca corrente (0 = prima di addestrare). La loss di addestramento è misurata sui punti originali. t*: migliore epoca finora (quella i cui pesi si ripristinano). attesa: epoche dall’ultimo miglioramento, contro la pazienza. Validazione a 500: la loss di validazione se non ci si fosse fermati mai (500 è l’ultima epoca).',
    en: 't: current epoch (0 = before training). The training loss is measured on the original points. t*: best epoch so far (the one whose weights are restored). wait: epochs since the last improvement, against the patience. Validation at 500: the validation loss had training never stopped (500 is the last epoch).',
  },
  waitValue: { it: '{w} / {p}', en: '{w} / {p}' },
  epochValue: { it: '{t} / {stop}', en: '{t} / {stop}' },
  badge: {
    start: {
      label: { it: 'Prima dell’addestramento', en: 'Before training' },
      hint: { it: 'Premi «Avvia» o passa all’epoca finale per vedere quando e perché ci si ferma.', en: 'Press “Play” or move to the final epoch to see when and why training stops.' },
    },
    running: {
      label: { it: 'Addestramento in corso', en: 'Training in progress' },
      hint: {
        it: 'Epoca migliore finora: {best}. Da {w} epoche (su {p}) la validazione non migliora di più di Δ = {delta}.',
        en: 'Best epoch so far: {best}. For {w} epochs (out of {p}) the validation loss has not improved by more than Δ = {delta}.',
      },
    },
    stopped: {
      label: { it: 'Si ferma all’epoca {stop}', en: 'Stops at epoch {stop}' },
      hint: {
        it: 'Si ripristinano i pesi dell’epoca {best} (loss di validazione {val}). Senza fermarsi, all’epoca 500 la validazione sarebbe {end}.',
        en: 'The weights of epoch {best} are restored (validation loss {val}). Without stopping, at epoch 500 the validation loss would be {end}.',
      },
    },
    notStopped: {
      label: { it: 'Non si è fermato in 500 epoche', en: 'Did not stop in 500 epochs' },
      hint: {
        it: 'La pazienza non è mai stata esaurita: l’epoca migliore è la {best} (loss di validazione {val}). Il limite di 500 epoche ferma comunque l’addestramento.',
        en: 'The patience was never used up: the best epoch is {best} (validation loss {val}). The 500-epoch limit stops training anyway.',
      },
    },
    diverged: {
      label: { it: 'Divergenza', en: 'Divergence' },
      hint: { it: 'Il learning rate è oltre il limite di stabilità 2/λ: la loss esplode.', en: 'The learning rate is beyond the stability limit 2/λ: the loss explodes.' },
    },
  },
  earlyLegend: {
    train: { it: 'loss di addestramento (punti originali)', en: 'training loss (original points)' },
    val: { it: 'loss di validazione', en: 'validation loss' },
    ghost: { it: 'dopo lo stop (non eseguito)', en: 'after the stop (not run)' },
    floor: { it: 'rumore irriducibile σ²', en: 'irreducible noise σ²' },
    patience: { it: 'finestra di pazienza', en: 'patience window' },
    best: { it: 'epoca migliore (pesi ripristinati)', en: 'best epoch (weights restored)' },
    stop: { it: 'epoca di stop', en: 'stop epoch' },
    truth: { it: 'funzione vera', en: 'true function' },
    trainPoints: { it: 'punti di addestramento', en: 'training points' },
    copies: { it: 'copie rumorose (aumentazione)', en: 'noisy copies (augmentation)' },
    valPoints: { it: 'punti di validazione', en: 'validation points' },
    fit: { it: 'curva all’epoca corrente', en: 'curve at the current epoch' },
    fitBest: { it: 'curva all’epoca migliore', en: 'curve at the best epoch' },
  },
  earlyHowToRead: {
    it: 'In alto le due loss per epoca: quella di addestramento scende sempre, quella di validazione scende, tocca un minimo e poi risale. La fascia grigia è la finestra di pazienza: le epoche passate dopo l’ultimo miglioramento (il rombo verde). Quando la fascia è lunga quanto la pazienza, il training si ferma (linea «stop») e si ripristinano i pesi del rombo. Dopo lo stop la parte tratteggiata mostra cosa sarebbe successo senza fermarsi, e la linea tratteggiata orizzontale è il rumore irriducibile σ²: sotto non si può scendere in media. In basso la curva del polinomio all’epoca corrente (linea piena) e a quella migliore (tratteggio verde) sui punti: cerchi pieni di addestramento, quadrati vuoti di validazione, cerchietti vuoti le copie rumorose.',
    en: 'At the top the two losses by epoch: the training loss always falls, the validation loss falls, reaches a minimum and then rises. The gray band is the patience window: the epochs since the last improvement (the green diamond). When the band is as long as the patience, training stops (the “stop” line) and the weights of the diamond are restored. After the stop the dashed part shows what would have happened without stopping, and the horizontal dashed line is the irreducible noise σ²: on average you cannot go below it. At the bottom the polynomial at the current epoch (solid line) and at the best one (green dashed) on the points: filled circles for training, hollow squares for validation, small hollow circles for the noisy copies.',
  },

  // ---- Preview -------------------------------------------------------------------------------------------------------
  previewPatience: { it: 'Pazienza (epoche)', en: 'Patience (epochs)' },
  previewSummary: {
    it: 'Epoca migliore: {best} · si ferma all’epoca {stop} · ripristina i pesi dell’epoca {best}',
    en: 'Best epoch: {best} · stops at epoch {stop} · restores the weights of epoch {best}',
  },
  previewSummaryNone: {
    it: 'Epoca migliore: {best} · non si ferma in 500 epoche',
    en: 'Best epoch: {best} · does not stop within 500 epochs',
  },
  previewHint: {
    it: 'Muovi la pazienza: la fascia grigia cresce e lo stop si sposta, ma la migliore epoca resta quella.',
    en: 'Move the patience: the gray band grows and the stop moves, but the best epoch stays the same.',
  },

  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
};
