import type { Lang, LangText } from '../../i18n';
import type { ActivationId, InitId, Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  chartTitle: { it: 'Istogrammi delle attivazioni, strato per strato', en: 'Activation histograms, layer by layer' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Misure', en: 'Measurements' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  initLabel: { it: 'Inizializzazione dei pesi', en: 'Weight initialization' },
  activationLabel: { it: 'Funzione di attivazione', en: 'Activation function' },
  depth: { it: 'Profondità L (strati)', en: 'Depth L (layers)' },
  gain: { it: 'Guadagno g (moltiplica i pesi)', en: 'Gain g (scales the weights)' },
  gainPreview: { it: 'Guadagno g (moltiplica Xavier)', en: 'Gain g (scales Xavier)' },
  previewHint: {
    it: 'Rete a 6 strati con tanh. Muovi g: sotto 1 il segnale si spegne, sopra 1 le unità saturano.',
    en: '6-layer tanh network. Move g: below 1 the signal dies out, above 1 the units saturate.',
  },
  setupNote: {
    it: 'Ogni strato ha 100 unità, nessun bias; ingresso: 64 esempi con valori N(0, 1). Gli stessi numeri casuali (seed fisso) servono per ogni scelta, quindi cambia solo la scala dei pesi.',
    en: 'Every layer has 100 units and no bias; input: 64 examples with N(0, 1) values. The same random numbers (fixed seed) are used for every choice, so only the scale of the weights changes.',
  },
  init: {
    zeros: { it: 'Tutti zero', en: 'All zeros' },
    constant: { it: 'Costante 0.1', en: 'Constant 0.1' },
    small: { it: 'N(0, 0.01²)', en: 'N(0, 0.01²)' },
    normal: { it: 'N(0, 1)', en: 'N(0, 1)' },
    xavier: { it: 'Xavier', en: 'Xavier' },
    he: { it: 'He', en: 'He' },
  } satisfies Record<InitId, LangText>,
  activation: {
    tanh: { it: 'tanh', en: 'tanh' },
    relu: { it: 'ReLU', en: 'ReLU' },
  } satisfies Record<ActivationId, LangText>,
  layer: { it: 'strato {l}', en: 'layer {l}' },
  panelStd: { it: 'σ = {std}', en: 'σ = {std}' },
  panelSaturated: { it: 'saturate {p}', en: 'saturated {p}' },
  panelDead: { it: 'spente {p}', en: 'silent {p}' },
  panelOverflow: { it: 'oltre 4: {p}', en: 'above 4: {p}' },
  panelAria: {
    tanh: {
      it: 'Strato {l}: deviazione standard {std}, {sat} delle attivazioni saturate (|a| oltre 0.99).',
      en: 'Layer {l}: standard deviation {std}, {sat} of the activations saturated (|a| above 0.99).',
    },
    relu: {
      it: 'Strato {l}: deviazione standard {std}, {dead} delle attivazioni uguali a zero, {over} oltre 4.',
      en: 'Layer {l}: standard deviation {std}, {dead} of the activations equal to zero, {over} above 4.',
    },
  } satisfies Record<ActivationId, LangText>,
  chartAria: {
    it: 'Istogrammi delle attivazioni di {depth} strati, con inizializzazione {init} e attivazione {activation}. Ultimo strato: deviazione standard {std}, {regime}.',
    en: 'Activation histograms of {depth} layers, with {init} initialization and {activation} activation. Last layer: standard deviation {std}, {regime}.',
  },
  readoutFlaggedTanh: { it: 'saturate', en: 'saturated' },
  readoutFlaggedRelu: { it: 'uguali a zero', en: 'equal to zero' },
  readoutDistinct: { it: 'unità diverse', en: 'different units' },
  readoutWeight: { it: 'peso', en: 'weight' },
  weightConstant: { it: '0 (tutti i pesi = {w})', en: '0 (every weight = {w})' },
  legendBars: {
    it: 'Barre: quante attivazioni cadono in ogni intervallo (altezza relativa alla barra più alta del grafico)',
    en: 'Bars: how many activations fall in each interval (height relative to the tallest bar of the chart)',
  },
  legendEdgeTanh: {
    it: 'Colonne ai lati: attivazioni saturate, sotto −0.99 o sopra +0.99 (altezza = quota sul totale)',
    en: 'Side columns: saturated activations, below −0.99 or above +0.99 (height = share of the total)',
  },
  legendDead: {
    it: 'Colonna a sinistra: attivazioni esattamente uguali a zero (altezza = quota sul totale)',
    en: 'Left column: activations exactly equal to zero (height = share of the total)',
  },
  legendOverflow: {
    it: 'Colonna a destra: attivazioni oltre 4, fuori scala (altezza = quota sul totale)',
    en: 'Right column: activations above 4, off the scale (height = share of the total)',
  },
  howToReadTanh: {
    it: 'Ogni riquadro è uno strato: l’asse orizzontale va sempre da −1 a +1, uguale in tutti i riquadri, quindi puoi confrontarli. Una campana larga al centro è un segnale sano. Una barra sola stretta al centro è un segnale che si è spento (σ minuscola). Colonne alte ai lati sono unità saturate, dove la derivata di tanh è quasi zero. Ogni riquadro riporta la deviazione standard σ di tutte le attivazioni dello strato (64 esempi × 100 unità). L’ingresso ha σ = 1. Il distintivo giudica l’ultimo strato: sotto 0.05 il segnale è svanito; per tanh, almeno metà delle attivazioni saturate è un segnale bloccato; se tutte le unità sono identiche c’è simmetria.',
    en: 'Each panel is a layer: the horizontal axis always runs from −1 to +1, the same in every panel, so you can compare them. A wide bell in the middle is a healthy signal. A single narrow bar in the middle is a signal that has died out (tiny σ). Tall side columns are saturated units, where the derivative of tanh is almost zero. Each panel reports the standard deviation σ of all the activations of the layer (64 examples × 100 units). The input has σ = 1. The badge judges the last layer: below 0.05 the signal has vanished; for tanh, at least half of the activations saturated means a stuck signal; if all units are identical there is symmetry.',
  },
  howToReadRelu: {
    it: 'Ogni riquadro è uno strato: l’asse orizzontale va sempre da 0 a 4, uguale in tutti i riquadri, quindi puoi confrontarli. La colonna a sinistra è la quota di unità spente (output esattamente 0): con ReLU circa metà è normale. Le barre mostrano la forma della parte positiva. Se il segnale si spegne, tutte le barre si ammassano vicino a 0; se esplode, la colonna a destra (oltre 4) cresce. Ogni riquadro riporta la deviazione standard σ di tutte le attivazioni dello strato (64 esempi × 100 unità). L’ingresso ha σ = 1. Il distintivo giudica l’ultimo strato: sotto 0.05 il segnale è svanito; sopra 20 è esploso; se tutte le unità attive sono identiche, o nessuna lo è, c’è simmetria.',
    en: 'Each panel is a layer: the horizontal axis always runs from 0 to 4, the same in every panel, so you can compare them. The left column is the share of silent units (output exactly 0): about half is normal with ReLU. The bars show the shape of the positive part. If the signal dies out, all bars pile up near 0; if it explodes, the right column (above 4) grows. Each panel reports the standard deviation σ of all the activations of the layer (64 examples × 100 units). The input has σ = 1. The badge judges the last layer: below 0.05 the signal has vanished; above 20 it has exploded; if all active units are identical, or none is, there is symmetry.',
  },
  regime: {
    stable: {
      label: { it: 'Segnale stabile', en: 'Stable signal' },
      hint: {
        it: 'Nell’ultimo strato la deviazione standard è tra 0.05 e 20 e le unità sono diverse tra loro.',
        en: 'In the last layer the standard deviation is between 0.05 and 20 and the units differ from one another.',
      },
    },
    vanishing: {
      label: { it: 'Segnale svanito', en: 'Vanished signal' },
      hint: {
        it: 'La deviazione standard dell’ultimo strato è sotto 0.05: la rete quasi non vede più l’ingresso.',
        en: 'The standard deviation of the last layer is below 0.05: the network hardly sees the input any more.',
      },
    },
    saturated: {
      label: { it: 'Unità saturate', en: 'Saturated units' },
      hint: {
        it: 'Almeno metà delle attivazioni dell’ultimo strato è sopra 0.99 in valore assoluto: la derivata di tanh lì è quasi zero.',
        en: 'At least half of the activations of the last layer are above 0.99 in absolute value: the derivative of tanh there is almost zero.',
      },
    },
    exploding: {
      label: { it: 'Segnale esploso', en: 'Exploded signal' },
      hint: {
        it: 'La deviazione standard dell’ultimo strato è sopra 20: i valori crescono a ogni strato.',
        en: 'The standard deviation of the last layer is above 20: the values grow at every layer.',
      },
    },
    symmetric: {
      label: { it: 'Simmetria: unità identiche', en: 'Symmetry: identical units' },
      hint: {
        it: 'Nell’ultimo strato al massimo un’unità attiva è diversa dalle altre: durante l’addestramento riceverebbero tutte lo stesso gradiente.',
        en: 'In the last layer at most one active unit differs from the others: during training they would all receive the same gradient.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,
  regimeShort: {
    stable: { it: 'segnale stabile', en: 'stable signal' },
    vanishing: { it: 'segnale svanito', en: 'vanished signal' },
    saturated: { it: 'unità saturate', en: 'saturated units' },
    exploding: { it: 'segnale esploso', en: 'exploded signal' },
    symmetric: { it: 'unità identiche', en: 'identical units' },
  } satisfies Record<Regime, LangText>,
} as const;
