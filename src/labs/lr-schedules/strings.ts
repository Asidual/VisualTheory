import type { Lang, LangText } from '../../i18n';
import type { CompareMode, Outcome, ScheduleKind } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  scheduleLabel: { it: 'Schedule', en: 'Schedule' },
  compareLabel: { it: 'Confronta con (tratteggiato)', en: 'Compare with (dashed)' },
  kinds: {
    constant: { it: 'Costante', en: 'Constant' },
    step: { it: 'A gradini', en: 'Step' },
    exponential: { it: 'Esponenziale', en: 'Exponential' },
    cosine: { it: 'Coseno', en: 'Cosine' },
  } satisfies Record<ScheduleKind, LangText>,
  compares: {
    none: { it: 'Nessuno', en: 'None' },
    constant: { it: 'η costante', en: 'Constant η' },
    noWarmup: { it: 'Senza warmup', en: 'No warmup' },
  } satisfies Record<CompareMode, LangText>,

  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  etaMax: { it: 'Learning rate di picco ηₘₐₓ', en: 'Peak learning rate ηₘₐₓ' },
  warmup: { it: 'Warmup W (passi)', en: 'Warmup W (steps)' },
  gamma: { it: 'Fattore di decadimento γ', en: 'Decay factor γ' },
  interval: { it: 'Intervallo S (passi)', en: 'Interval S (steps)' },
  inspect: { it: 'Passo ispezionato t', en: 'Inspected step t' },
  newNoise: { it: 'Nuova estrazione del rumore ({n} di {m})', en: 'New noise draw ({n} of {m})' },
  previewHint: {
    it: 'Cambia la durata del warmup W e guarda come cambia la curva di ηₜ.',
    en: 'Change the warmup length W and watch how the ηₜ curve changes.',
  },
  previewWarmup: { it: 'Warmup W (passi)', en: 'Warmup W (steps)' },

  scheduleTitle: { it: 'Learning rate a ogni passo', en: 'Learning rate at every step' },
  lossTitle: { it: 'Loss durante l’addestramento (scala logaritmica)', en: 'Loss during training (log scale)' },
  axisStep: { it: 'passo t', en: 'step t' },
  axisEta: { it: 'ηₜ', en: 'ηₜ' },
  axisLoss: { it: 'loss', en: 'loss' },
  scheduleAria: {
    it: 'Grafico del learning rate in funzione del passo: schedule {kind}, picco {eta}, warmup di {w} passi. Al passo {t} vale {value}.',
    en: 'Chart of the learning rate against the step: {kind} schedule, peak {eta}, warmup of {w} steps. At step {t} it equals {value}.',
  },
  lossAria: {
    it: 'Grafico della loss in funzione del passo, in scala logaritmica. Al passo {t} la loss vale {value}.',
    en: 'Chart of the loss against the step, on a logarithmic scale. At step {t} the loss equals {value}.',
  },
  previewAria: {
    it: 'Schedule coseno con warmup di {w} passi: il learning rate sale linearmente fino al picco {eta} e poi scende a 0 seguendo un coseno.',
    en: 'Cosine schedule with a warmup of {w} steps: the learning rate rises linearly to the peak {eta} and then falls to 0 along a cosine.',
  },

  seriesMain: { it: 'Schedule scelto', en: 'Chosen schedule' },
  seriesCompare: { it: 'Confronto', en: 'Comparison' },
  legendMain: { it: 'Schedule scelto (linea continua)', en: 'Chosen schedule (solid line)' },
  legendCompare: { it: 'Curva di confronto (tratteggiata)', en: 'Comparison curve (dashed)' },
  legendCursor: { it: 'Passo ispezionato t (linea verticale)', en: 'Inspected step t (vertical line)' },
  howToRead: {
    it: 'In alto vedi il learning rate ηₜ scelto passo per passo; in basso la loss che si ottiene eseguendo davvero l’SGD con quello schedule su dieci parametri con gradienti rumorosi (il rumore è fissato dal seme, quindi la stessa scelta dà sempre lo stesso grafico). La linea tratteggiata è il confronto, eseguito con lo stesso rumore. Se la loss si ferma su un fondo che sale e scende, η è ancora troppo grande; se scende lenta e regolare, η è piccolo o è calato troppo presto; se esplode, la curva si interrompe e compare l’avviso.',
    en: 'The top chart shows the learning rate ηₜ chosen step by step; the bottom one shows the loss you actually get by running SGD with that schedule on ten parameters with noisy gradients (the noise is fixed by the seed, so the same choice always gives the same chart). The dashed line is the comparison, run on the same noise. If the loss stops on a floor that jitters up and down, η is still too large; if it falls slowly and smoothly, η is small or dropped too early; if it blows up, the curve stops and the warning appears.',
  },

  readoutTitle: { it: 'Valori', en: 'Values' },
  finalLoss: { it: 'Loss finale', en: 'Final loss' },
  compareFinalLoss: { it: 'Loss finale del confronto', en: 'Comparison final loss' },
  outcome: {
    converged: {
      label: { it: 'Convergenza', en: 'Converged' },
      hint: {
        it: 'Loss finale {loss}, sotto {thr}: alla fine η è abbastanza piccolo da smorzare il rumore e i parametri sono arrivati vicino al minimo.',
        en: 'Final loss {loss}, below {thr}: by the end η is small enough to damp the noise and the parameters have reached the minimum’s neighbourhood.',
      },
    },
    noisy: {
      label: { it: 'Non ancora bassa', en: 'Not low enough' },
      hint: {
        it: 'Loss finale {loss}, sopra {thr}: o η è ancora grande alla fine (fondo rumoroso) o è troppo piccolo, o è calato troppo presto (strada non percorsa).',
        en: 'Final loss {loss}, above {thr}: either η is still large at the end (noise floor), or it is too small, or it dropped too early (not enough distance covered).',
      },
    },
    diverged: {
      label: { it: 'Divergenza', en: 'Diverged' },
      hint: {
        it: 'La loss è esplosa al passo {n}: in quel punto il passo era troppo grande per la curvatura. Prova ad aggiungere un warmup o ad abbassare ηₘₐₓ.',
        en: 'The loss blew up at step {n}: at that point the step was too large for the curvature. Try adding a warmup or lowering ηₘₐₓ.',
      },
    },
  } satisfies Record<Outcome, { label: LangText; hint: LangText }>,

  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  sameNoise: {
    it: 'Il rumore è lo stesso per tutte le curve: cambia solo lo schedule.',
    en: 'The noise is the same for every curve: only the schedule changes.',
  },
};

/** TeX of the schedule formula, shown above the charts (t counts from the start of the run, s = t − W). */
export const scheduleTex: Record<ScheduleKind, string> = {
  constant: String.raw`\eta_t=\eta_{\max}`,
  step: String.raw`\eta_t=\eta_{\max}\,\gamma^{\lfloor s/S\rfloor}`,
  exponential: String.raw`\eta_t=\eta_{\max}\,\gamma^{\,s/S}`,
  cosine: String.raw`\eta_t=\tfrac12\,\eta_{\max}\left(1+\cos\frac{\pi s}{T-W}\right)`,
};

/** Warmup part of the formula (rendered next to `scheduleTex`, wrapping onto the next line on narrow screens). */
export const warmupTex: Record<Lang, string> = {
  it: String.raw`\text{warmup }(t<W):\ \eta_t=\eta_{\max}\,\frac{t+1}{W}`,
  en: String.raw`\text{warmup }(t<W):\ \eta_t=\eta_{\max}\,\frac{t+1}{W}`,
};

/** Definition of s, shown after the schedule and the warmup. */
export const offsetTex: Record<Lang, string> = {
  it: String.raw`s=t-W\ \text{ dopo il warmup}`,
  en: String.raw`s=t-W\ \text{ after the warmup}`,
};
