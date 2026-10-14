import type { Lang, LangText } from '../../i18n';
import type { Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori al passo corrente', en: 'Values at the current step' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  unrolledTitle: { it: 'La rete srotolata nel tempo', en: 'The network unrolled in time' },
  influenceTitle: { it: 'Quanto conta ancora il primo passo (scala log)', en: 'How much the first step still matters (log scale)' },
  weightsTitle: { it: 'I parametri, uguali a ogni passo', en: 'The parameters, the same at every step' },

  rho: { it: 'Scala spettrale ρ di Wₕₕ', en: 'Spectral scale ρ of Wₕₕ' },
  length: { it: 'Lunghezza T della sequenza', en: 'Sequence length T' },
  sequence: { it: 'Sequenza di ingresso (solo 0 e 1)', en: 'Input sequence (0s and 1s only)' },
  sequenceHint: {
    it: 'Scrivi fino a 30 valori, anche separati da spazi o virgole.',
    en: 'Type up to 30 values, optionally separated by spaces or commas.',
  },
  sequenceTooShort: { it: 'Servono almeno 2 valori (0 o 1).', en: 'At least 2 values (0 or 1) are needed.' },
  presets: { it: 'Sequenze pronte', en: 'Ready-made sequences' },
  presetPulse: { it: 'Impulso', en: 'Pulse' },
  presetAlternating: { it: 'Alternata', en: 'Alternating' },
  presetExample: { it: 'Esempio', en: 'Example' },
  clipping: { it: 'Clipping del gradiente', en: 'Gradient clipping' },
  clipOff: { it: 'No', en: 'Off' },
  clipOn: { it: 'Sì', en: 'On' },
  threshold: { it: 'Soglia τ', en: 'Threshold τ' },

  timeAxis: { it: 'tempo: passo t', en: 'time: step t' },
  influenceX: { it: 'passo t', en: 'step t' },
  influenceY: { it: 'scala logaritmica', en: 'log scale' },

  weightsNote: {
    it: 'Le stesse tre matrici servono in ogni colonna del diagramma: la rete ha sempre gli stessi parametri, qualunque sia la lunghezza T.',
    en: 'The same three matrices are used in every column of the diagram: the network always has the same parameters, whatever the length T.',
  },
  weightsHh: { it: 'matrice 8×8 di Wₕₕ', en: '8×8 matrix Wₕₕ' },
  weightsXh: { it: 'vettore Wₓₕ', en: 'vector Wₓₕ' },
  weightsB: { it: 'vettore b', en: 'vector b' },

  fixedWeights: {
    it: 'Pesi fissi (seme {seed}): {n} unità nascoste, ingressi 0/1, nessun addestramento. Wₕₕ = ρ·Q con Q ortogonale, quindi ρ è sia la sua norma spettrale sia il modulo dei suoi autovalori. Il gradiente completo (BPTT) è quello della perdita ½(y − 1)² calcolata solo all’ultimo passo.',
    en: 'Fixed weights (seed {seed}): {n} hidden units, 0/1 inputs, no training. Wₕₕ = ρ·Q with Q orthogonal, so ρ is both its spectral norm and the modulus of its eigenvalues. The full gradient (BPTT) is that of the loss ½(y − 1)² computed at the last step only.',
  },
  previewHint: {
    it: 'Cambia ρ e guarda come cambia lo stato nascosto: le matrici sono sempre le stesse a ogni passo.',
    en: 'Change ρ and watch the hidden state change: the matrices are the same at every step.',
  },

  timelineAria: {
    it: 'Rete ricorrente srotolata su {T} passi con ρ = {rho}. Passo {t}: ingresso {x}, stato nascosto di norma {hn}, uscita {y}.',
    en: 'Recurrent network unrolled over {T} steps with ρ = {rho}. Step {t}: input {x}, hidden state of norm {hn}, output {y}.',
  },
  timelineAria0: {
    it: 'Rete ricorrente srotolata su {T} passi con ρ = {rho}. Passo 0: solo lo stato iniziale, tutto zero.',
    en: 'Recurrent network unrolled over {T} steps with ρ = {rho}. Step 0: only the initial state, all zeros.',
  },
  influenceAria: {
    it: 'Grafico in scala logaritmica con ρ = {rho}. La norma di ∂hₜ/∂h₁ (linea continua) va da 1 al passo 1 a {last} al passo {T}; capovolgere il primo ingresso cambia lo stato di {flip} al passo {T} (tratteggio); il limite ρ elevato a t−1 (puntini) vale {bound}.',
    en: 'Log-scale chart with ρ = {rho}. The norm of ∂hₜ/∂h₁ (solid line) goes from 1 at step 1 to {last} at step {T}; flipping the first input changes the state by {flip} at step {T} (dashed); the bound ρ to the power t−1 (dotted) is {bound}.',
  },
  weightsAriaHh: {
    it: 'Matrice Wₕₕ, 8 righe e 8 colonne, uguale a ρ per una matrice ortogonale fissa; colori arancione per i valori positivi, blu per i negativi.',
    en: 'Matrix Wₕₕ, 8 rows and 8 columns, equal to ρ times a fixed orthogonal matrix; orange for positive values, blue for negative ones.',
  },
  weightsAriaXh: {
    it: 'Vettore Wₓₕ, 8 valori fissi tra −0.5 e 0.5.',
    en: 'Vector Wₓₕ, 8 fixed values between −0.5 and 0.5.',
  },
  weightsAriaB: {
    it: 'Vettore b, 8 valori fissi vicini a zero.',
    en: 'Vector b, 8 fixed values close to zero.',
  },

  legendPos: { it: 'Valore positivo (arancione)', en: 'Positive value (orange)' },
  legendNeg: { it: 'Valore negativo (blu)', en: 'Negative value (blue)' },
  legendZero: { it: 'Valore vicino a zero (grigio)', en: 'Value close to zero (grey)' },
  legendBit: { it: 'Ingresso pari a 1 (pieno); 0 è grigio', en: 'Input equal to 1 (solid); 0 is grey' },
  legendArrow: {
    it: 'Frecce (se c’è spazio): gli stessi pesi, riusati a ogni passo',
    en: 'Arrows (when there is room): the same weights, reused at every step',
  },
  legendInfluence: {
    it: 'Linea continua: norma del gradiente dal passo t al passo 1',
    en: 'Solid line: norm of the gradient from step t back to step 1',
  },
  legendFlip: {
    it: 'Tratteggio: di quanto cambia davvero lo stato se si capovolge il primo ingresso',
    en: 'Dashed: how much the state really changes if the first input is flipped',
  },
  legendBound: {
    it: 'Puntini: il limite ρ elevato alla potenza t−1',
    en: 'Dotted: the bound ρ raised to the power t−1',
  },
  howToRead: {
    it: 'In alto, ogni colonna è un istante: l’ingresso è in basso, lo stato nascosto è la pila di celle colorate (una per unità) e l’uscita è in alto. Premi Passo per far avanzare il tempo: la colonna cerchiata è il passo corrente. Le frecce, quando c’è spazio per disegnarle, sono sempre gli stessi pesi. Il grafico in basso, in scala logaritmica, mostra quanto il passo 1 influenza ancora lo stato al passo t: se la linea continua scende di molti ordini di grandezza il gradiente svanisce, se sale esplode. Il tratteggio è l’effetto reale sullo stato, che non può superare il massimo della tanh.',
    en: 'At the top, every column is an instant: the input is at the bottom, the hidden state is the stack of coloured cells (one per unit) and the output is on top. Press Step to move time on: the circled column is the current step. The arrows, when there is room to draw them, are always the same weights. The chart below, on a logarithmic scale, shows how much step 1 still influences the state at step t: if the solid line falls by many orders of magnitude the gradient vanishes, if it rises it explodes. The dashed line is the real effect on the state, which cannot exceed what tanh allows.',
  },

  regime: {
    vanishing: {
      label: { it: 'Memoria che svanisce', en: 'Fading memory' },
      hint: {
        it: 'Dopo {n} passi il primo ingresso arriva con un fattore {r}: il gradiente è quasi nullo e la rete non riesce a collegare la fine della sequenza con il suo inizio.',
        en: 'After {n} steps the first input arrives with a factor {r}: the gradient is almost zero and the network cannot link the end of the sequence with its start.',
      },
    },
    stable: {
      label: { it: 'Né svanisce né esplode', en: 'Neither vanishing nor exploding' },
      hint: {
        it: 'Dal passo {n} al passo 1 il gradiente si moltiplica per {r}, un valore tra 0.01 e 100.',
        en: 'From step {n} back to step 1 the gradient is multiplied by {r}, a value between 0.01 and 100.',
      },
    },
    exploding: {
      label: { it: 'Gradiente che esplode', en: 'Exploding gradient' },
      hint: {
        it: 'Dal passo {n} al passo 1 il gradiente si moltiplica per {r}: gli aggiornamenti diventano enormi. Il clipping limita il passo, non la causa.',
        en: 'From step {n} back to step 1 the gradient is multiplied by {r}: updates become huge. Clipping limits the step, not the cause.',
      },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText }>,

  clippedNote: {
    it: 'Clipping attivo: ‖g‖ = {before} supera τ, quindi il gradiente è moltiplicato per {f} e arriva a norma {after}.',
    en: 'Clipping on: ‖g‖ = {before} exceeds τ, so the gradient is multiplied by {f} and ends up with norm {after}.',
  },
  clipIdleNote: {
    it: 'Clipping attivo: ‖g‖ = {total} non supera τ, quindi non cambia nulla.',
    en: 'Clipping on: ‖g‖ = {total} does not exceed τ, so nothing changes.',
  },
  stepZero: { it: 'Passo 0: solo lo stato iniziale h₀ = 0.', en: 'Step 0: only the initial state h₀ = 0.' },
} as const;
