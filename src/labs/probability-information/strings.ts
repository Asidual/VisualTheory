import type { Lang, LangText } from '../../i18n';
import type { Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  editingLabel: { it: 'Distribuzione da modificare', en: 'Distribution to edit' },
  editP: { it: 'P (verità)', en: 'P (truth)' },
  editQ: { it: 'Q (modello)', en: 'Q (model)' },
  outcomes: { it: 'Numero di esiti n', en: 'Number of outcomes n' },
  unitLabel: { it: 'Unità del logaritmo', en: 'Logarithm unit' },
  unitBit: { it: 'bit (log₂)', en: 'bits (log₂)' },
  unitNat: { it: 'nat (ln)', en: 'nats (ln)' },
  readoutTitle: { it: 'Valori ricalcolati al volo', en: 'Values recomputed live' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  chartTitle: { it: 'Le due distribuzioni', en: 'The two distributions' },
  curveTitle: { it: 'Il caso della moneta: le curve', en: 'The coin case: the curves' },
  tableTitle: { it: 'Contributo di ogni esito', en: 'Contribution of each outcome' },
  tableCaption: {
    it: 'Ogni colonna somma alla quantità del suo nome. Misure in {unit}. Un termine della KL può essere negativo: conta solo la somma.',
    en: 'Each column sums to the quantity it names. Measured in {unit}. A single KL term can be negative: only the sum matters.',
  },
  tableRegion: { it: 'Tabella dei contributi (scorrevole)', en: 'Contributions table (scrollable)' },
  colOutcome: { it: 'Esito', en: 'Outcome' },
  rowTotal: { it: 'Somma', en: 'Sum' },
  totalH: { it: 'H(P)', en: 'H(P)' },
  totalCross: { it: 'H(P, Q)', en: 'H(P, Q)' },
  totalKl: { it: 'KL', en: 'KL' },

  previewSlider: { it: 'p = P(Testa)', en: 'p = P(Heads)' },
  previewHint: {
    it: 'Muovi p: l’entropia è massima per una moneta equa (1 bit) e va a 0 quando l’esito è certo.',
    en: 'Move p: the entropy is largest for a fair coin (1 bit) and goes to 0 when the outcome is certain.',
  },
  previewX: { it: 'p = probabilità di Testa', en: 'p = probability of Heads' },
  previewAria: {
    it: 'Entropia H(p) di una moneta in funzione di p, in bit. Con p = {p} l’entropia vale {h} bit.',
    en: 'Entropy H(p) of a coin as a function of p, in bits. With p = {p} the entropy is {h} bits.',
  },

  curveX: { it: 'probabilità dell’esito 1 (p₁ o q₁)', en: 'probability of outcome 1 (p₁ or q₁)' },
  curveAria: {
    it: 'Due curve per una moneta, in {unit}. Entropia H(p₁) al variare di p₁; cross-entropy di P con un modello Q al variare di q₁, che ha il minimo dove q₁ = p₁. Ora P = ({p1}, {p2}) con entropia {h}; Q = ({q1}, {q2}) con cross-entropy {ce}.',
    en: 'Two curves for a coin, in {unit}. Entropy H(p₁) as p₁ varies; cross-entropy of P with a model Q as q₁ varies, with its minimum where q₁ = p₁. Now P = ({p1}, {p2}) with entropy {h}; Q = ({q1}, {q2}) with cross-entropy {ce}.',
  },
  barsAria: {
    it: 'Grafico a barre di P e Q su {n} esiti. P: {p}. Q: {q}.',
    en: 'Bar chart of P and Q over {n} outcomes. P: {p}. Q: {q}.',
  },
  barsRegion: { it: 'Grafico delle distribuzioni (scorrevole)', en: 'Distributions chart (scrollable)' },

  legendP: { it: 'P: la distribuzione vera', en: 'P: the true distribution' },
  legendQ: { it: 'Q: il modello', en: 'Q: the model' },
  legendWarn: {
    it: 'Q dà probabilità 0 a un esito possibile per P',
    en: 'Q gives probability 0 to an outcome that is possible under P',
  },
  legendEntropy: { it: 'Curva dell’entropia H(p₁)', en: 'Entropy curve H(p₁)' },
  legendCross: { it: 'Curva della cross-entropy H(P, Q) al variare di q₁', en: 'Cross-entropy curve H(P, Q) as q₁ varies' },
  howToRead: {
    it: 'Le barre mostrano, per ogni esito, la probabilità secondo P (la verità) e secondo Q (il modello): sono due distribuzioni e ciascuna somma a 1, quindi muovere uno slider ridistribuisce il resto. La tabella spezza le tre quantità nei contributi dei singoli esiti: sommando le colonne ottieni H(P), H(P, Q) e la KL. Con due esiti compare anche il grafico a curve: l’entropia della moneta al variare di p₁ e, per la P attuale, la cross-entropy al variare di q₁, che tocca il suo minimo H(P) dove q₁ = p₁. Un valore ∞ significa che Q dà probabilità 0 a un esito che P può produrre.',
    en: 'The bars show, for each outcome, the probability under P (the truth) and under Q (the model): they are two distributions and each sums to 1, so moving a slider redistributes the rest. The table splits the three quantities into the contributions of the single outcomes: summing the columns gives H(P), H(P, Q) and the KL. With two outcomes the curve chart also appears: the entropy of the coin as p₁ varies and, for the current P, the cross-entropy as q₁ varies, which touches its minimum H(P) where q₁ = p₁. A value ∞ means that Q gives probability 0 to an outcome that P can produce.',
  },

  regime: {
    matched: {
      label: { it: 'Q coincide con P', en: 'Q matches P' },
      hint: {
        it: 'KL = 0: il modello ha imparato la distribuzione vera e la cross-entropy è al suo minimo, l’entropia H(P).',
        en: 'KL = 0: the model has learned the true distribution and the cross-entropy is at its minimum, the entropy H(P).',
      },
    },
    close: {
      label: { it: 'Q è vicino a P', en: 'Q is close to P' },
      hint: {
        it: 'Il modello spreca solo {kl} {unit} in più, in media, a ogni osservazione.',
        en: 'The model wastes only {kl} {unit} more, on average, on every observation.',
      },
    },
    far: {
      label: { it: 'Q è lontano da P', en: 'Q is far from P' },
      hint: {
        it: 'Il modello spreca {kl} {unit} in più, in media, a ogni osservazione: tanto vale la KL.',
        en: 'The model wastes {kl} {unit} more, on average, on every observation: that is what the KL measures.',
      },
    },
    impossible: {
      label: { it: 'Q esclude un esito possibile', en: 'Q rules out a possible outcome' },
      hint: {
        it: 'Q dà probabilità 0 all’esito {outcome}, che P può produrre: la sorpresa è infinita, quindi H(P, Q) = ∞ e KL = ∞.',
        en: 'Q gives probability 0 to outcome {outcome}, which P can produce: the surprise is infinite, so H(P, Q) = ∞ and KL = ∞.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,
} as const;
