import type { Lang, LangText } from '../../i18n';
import type { Verdict } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // Controls
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  pLabel: { it: 'Probabilità di dropout p', en: 'Dropout probability p' },
  scaleLabel: { it: 'Scalatura 1/(1−p) durante l’addestramento', en: 'Scaling 1/(1−p) during training' },
  scaleOn: { it: 'Applicata', en: 'Applied' },
  scaleOff: { it: 'Dimenticata', en: 'Forgotten' },
  scaleNoteOn: {
    it: 'Inverted dropout: le unità accese valgono 1/(1−p) volte il loro valore, così in inferenza non c’è nulla da correggere.',
    en: 'Inverted dropout: the units that stay on are multiplied by 1/(1−p), so inference has nothing to correct.',
  },
  scaleNoteOff: {
    it: 'Senza scalatura, in inferenza ogni strato nascosto riceve attivazioni circa 1/(1−p) volte più grandi di quelle viste in addestramento.',
    en: 'Without scaling, at inference every hidden layer receives activations about 1/(1−p) times larger than the ones seen in training.',
  },
  scaleNoteZero: {
    it: 'Con p = 0 nessuna unità si spegne e 1/(1−p) = 1: la scalatura non cambia nulla.',
    en: 'With p = 0 no unit is switched off and 1/(1−p) = 1: the scaling changes nothing.',
  },
  playerTitle: { it: 'Addestramento passo per passo', en: 'Training step by step' },
  stepSlider: { it: 'Passo di addestramento t', en: 'Training step t' },

  // Titles of the charts (uppercase in the page: no Greek letters here)
  diagramTitle: { it: 'Rete e maschera del passo', en: 'Network and mask of the step' },
  fitTitle: { it: 'Curva imparata e dati', en: 'Learned curve and data' },
  lossTitle: { it: 'Loss durante l’addestramento (scala logaritmica)', en: 'Loss during training (log scale)' },
  readoutTitle: { it: 'Valori al passo corrente', en: 'Values at the current step' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // Diagram
  colInput: { it: 'ingresso', en: 'input' },
  colHidden1: { it: 'nascosto 1', en: 'hidden 1' },
  colHidden2: { it: 'nascosto 2', en: 'hidden 2' },
  colOutput: { it: 'uscita', en: 'output' },
  diagramCaption: {
    it: '{lead}, primo esempio del batch: strato 1 con {a1}/{n} unità accese, strato 2 con {a2}/{n}. Sono disegnate le prime {shown} unità di ogni strato.',
    en: '{lead}, first example of the batch: layer 1 with {a1}/{n} units on, layer 2 with {a2}/{n}. The first {shown} units of every layer are drawn.',
  },
  diagramLeadStep: { it: 'Passo {t}', en: 'Step {t}' },
  diagramLeadLast: {
    it: 'Fine dell’addestramento: mostrata la maschera dell’ultimo passo, il {t}',
    en: 'End of training: showing the mask of the last step, step {t}',
  },
  diagramScaled: {
    it: 'Le unità accese vengono moltiplicate per 1/(1−p) = {s}.',
    en: 'The units that stay on are multiplied by 1/(1−p) = {s}.',
  },
  diagramUnscaled: {
    it: 'Nessuna scalatura: le unità accese restano uguali (×1).',
    en: 'No scaling: the units that stay on are left as they are (×1).',
  },
  diagramAria: {
    it: 'Rete 1-{n}-{n}-1 con dropout p = {p}. Al passo {t} delle {shown} unità disegnate per strato restano accese {s1} nel primo strato nascosto e {s2} nel secondo.',
    en: 'Network 1-{n}-{n}-1 with dropout p = {p}. At step {t}, of the {shown} units drawn per layer, {s1} stay on in the first hidden layer and {s2} in the second.',
  },
  previewHint: {
    it: 'Sposta p: a ogni passo di addestramento una nuova maschera spegne a caso una frazione p delle unità.',
    en: 'Move p: at every training step a new mask switches off a random fraction p of the units.',
  },
  previewStep: { it: 'maschera del passo {t}', en: 'mask of step {t}' },

  // Fit chart
  fitAria: {
    it: 'Dodici punti di addestramento, la funzione vera tratteggiata e la curva imparata dalla rete al passo {t} con tutte le unità accese. Loss di addestramento {train}, loss di validazione {val}.',
    en: 'Twelve training points, the true function dashed and the curve learned by the network at step {t} with all units on. Training loss {train}, validation loss {val}.',
  },
  fitAriaLoading: {
    it: 'Dodici punti di addestramento e la funzione vera tratteggiata. La rete si sta addestrando.',
    en: 'Twelve training points and the dashed true function. The network is training.',
  },
  lossAria: {
    it: 'Loss di addestramento e di validazione (dropout spento) in funzione del passo, in scala logaritmica, a confronto con la stessa rete senza dropout. Passo corrente {t}.',
    en: 'Training and validation loss (dropout off) against the step, on a log scale, compared with the same network without dropout. Current step {t}.',
  },
  lossAxisX: { it: 'passo t', en: 'step t' },
  lossAxisY: { it: 'loss (MSE)', en: 'loss (MSE)' },
  training: { it: 'Addestramento in corso…', en: 'Training…' },
  clipNote: {
    it: 'La curva esce dal riquadro: con questi valori le predizioni sono molto più grandi dei dati.',
    en: 'The curve leaves the frame: with these settings the predictions are far larger than the data.',
  },

  // Legend
  legendUnitOn: { it: 'Unità accesa', en: 'Unit that stays on' },
  legendUnitOff: { it: 'Unità spenta dalla maschera (con ×)', en: 'Unit switched off by the mask (with ×)' },
  legendTrainPoints: { it: 'Punti di addestramento (12)', en: 'Training points (12)' },
  legendTrue: { it: 'Funzione vera, ignota alla rete', en: 'True function, unknown to the network' },
  legendFit: { it: 'Curva imparata (tutte le unità accese)', en: 'Learned curve (all units on)' },
  legendFitBase: { it: 'Stessa rete con p = 0', en: 'Same network with p = 0' },
  legendTrainLoss: { it: 'Loss di addestramento', en: 'Training loss' },
  legendValLoss: { it: 'Loss di validazione', en: 'Validation loss' },
  legendBaseLoss: { it: 'Le stesse due loss con p = 0 (tratteggio)', en: 'The same two losses with p = 0 (dashed)' },
  howToRead: {
    it: 'In alto la rete: a ogni passo di addestramento una maschera casuale spegne alcune unità nascoste (cerchi vuoti con ×) e i loro collegamenti (tratteggiati); ne sono disegnate 8 su 32 per strato. Al centro la curva imparata, calcolata con tutte le unità accese come si fa in inferenza, sui 12 punti di addestramento. Sotto, la loss di addestramento e quella di validazione (200 punti nuovi), sempre con dropout spento, a confronto con la stessa rete addestrata senza dropout (tratteggio). Curve e grafico dei dati si aggiornano ogni 10 passi. Un gap grande tra loss di validazione e di addestramento indica overfitting; una loss di addestramento alta indica underfitting. Il campione è fisso e piccolo: con un altro campione i numeri cambierebbero e il miglioramento non è garantito.',
    en: 'At the top, the network: at every training step a random mask switches off some hidden units (empty circles with ×) and their connections (dashed); 8 of the 32 units per layer are drawn. In the middle, the learned curve, computed with all units on as at inference, over the 12 training points. Below, the training loss and the validation loss (200 new points), always with dropout off, compared with the same network trained without dropout (dashed). Curves and data chart update every 10 steps. A large gap between validation and training loss means overfitting; a high training loss means underfitting. The sample is fixed and small: with another sample the numbers would change and the improvement is not guaranteed.',
  },

  // Readout (TeX labels per language)
  readoutLabels: {
    p: { it: String.raw`p`, en: String.raw`p` },
    scale: { it: String.raw`\text{fattore}`, en: String.raw`\text{factor}` },
    step: { it: String.raw`t`, en: String.raw`t` },
    train: { it: String.raw`\mathcal{L}_{\mathrm{train}}`, en: String.raw`\mathcal{L}_{\mathrm{train}}` },
    val: { it: String.raw`\mathcal{L}_{\mathrm{val}}`, en: String.raw`\mathcal{L}_{\mathrm{val}}` },
    gap: { it: String.raw`\mathcal{L}_{\mathrm{val}}-\mathcal{L}_{\mathrm{train}}`, en: String.raw`\mathcal{L}_{\mathrm{val}}-\mathcal{L}_{\mathrm{train}}` },
    trainOn: {
      it: String.raw`\mathcal{L}_{\mathrm{train}}^{\text{drop}}`,
      en: String.raw`\mathcal{L}_{\mathrm{train}}^{\text{drop}}`,
    },
  },
  readoutNote: {
    it: 'fattore: moltiplicatore delle unità accese in addestramento, 1/(1−p) se la scalatura è applicata. L_train con indice «drop»: loss misurata con il dropout acceso, quella che Adam minimizza.',
    en: 'factor: multiplier of the units that stay on during training, 1/(1−p) if the scaling is applied. L_train with superscript “drop”: loss measured with dropout on, the one Adam minimizes.',
  },
  scaleOffValue: { it: '1', en: '1' },

  // Verdicts
  verdict: {
    good: {
      label: { it: 'Generalizza bene', en: 'Generalizes well' },
      hint: {
        it: 'Né overfitting né underfitting: la loss di validazione resta entro 3 volte il rumore irriducibile σ² = {floor} (più è vicina a σ², meglio generalizza).',
        en: 'Neither overfitting nor underfitting: the validation loss stays within 3 times the irreducible noise σ² = {floor} (the closer to σ², the better it generalizes).',
      },
    },
    overfit: {
      label: { it: 'Overfitting', en: 'Overfitting' },
      hint: {
        it: 'La loss di addestramento è quasi nulla ma quella di validazione supera 3 volte il rumore σ² = {floor}: la rete ha imparato anche il rumore.',
        en: 'The training loss is almost zero but the validation loss is above 3 times the noise σ² = {floor}: the network has learned the noise too.',
      },
    },
    underfit: {
      label: { it: 'Underfitting', en: 'Underfitting' },
      hint: {
        it: 'Neanche i punti di addestramento vengono seguiti (loss di addestramento oltre 1.5 volte σ² = {floor}): p è troppo alta.',
        en: 'Even the training points are not followed (training loss above 1.5 times σ² = {floor}): p is too high.',
      },
    },
    mismatch: {
      label: { it: 'Addestramento e inferenza non coincidono', en: 'Training and inference disagree' },
      hint: {
        it: 'Con tutte le unità accese la loss è più del doppio di quella che Adam minimizza con il dropout: manca la scalatura 1/(1−p).',
        en: 'With all units on the loss is more than twice the one Adam minimizes with dropout: the 1/(1−p) scaling is missing.',
      },
    },
  } satisfies Record<Verdict, { label: LangText; hint: LangText }>,
} as const;
