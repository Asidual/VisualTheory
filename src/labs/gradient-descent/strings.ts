import type { Lang, LangText } from '../../i18n';
import type { Outcome } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  lr: { it: 'Learning rate η', en: 'Learning rate η' },
  startX: { it: 'Partenza: x₀', en: 'Start: x₀' },
  startY: { it: 'Partenza: y₀', en: 'Start: y₀' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori al passo corrente', en: 'Values at the current step' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  pickHint: {
    it: 'Clicca o trascina sul grafico per scegliere il punto di partenza.',
    en: 'Click or drag on the chart to choose the starting point.',
  },
  previewHint: {
    it: 'Cambia il learning rate η e guarda come cambia il percorso.',
    en: 'Change the learning rate η and watch how the path changes.',
  },
  lossTitle: { it: 'Loss a ogni passo (scala logaritmica)', en: 'Loss at every step (log scale)' },
  lossAxisX: { it: 'passo k', en: 'step k' },
  lossAxisY: { it: 'loss', en: 'loss' },
  contourAria: {
    it: 'Curve di livello di f(x, y) = {f} con il percorso della discesa del gradiente. Passo {k}: punto {p}, loss {loss}.',
    en: 'Contour lines of f(x, y) = {f} with the gradient descent path. Step {k}: point {p}, loss {loss}.',
  },
  surfaceAria: {
    it: 'Superficie 3D di f(x, y) = {f} con il percorso della discesa; trascina per ruotare, scorri per ingrandire. Con la tastiera: frecce per ruotare, + e − per lo zoom.',
    en: '3D surface of f(x, y) = {f} with the descent path; drag to rotate, scroll to zoom. With the keyboard: arrow keys rotate, + and − zoom.',
  },
  lossAria: {
    it: 'Grafico della loss in funzione del passo, in scala logaritmica.',
    en: 'Chart of the loss against the step, on a logarithmic scale.',
  },
  legendPath: { it: 'Percorso della discesa', en: 'Descent path' },
  legendStart: { it: 'Punto di partenza', en: 'Starting point' },
  legendEnd: { it: 'Punto attuale', en: 'Current point' },
  legendMin: { it: 'Minimo', en: 'Minimum' },
  legendSaddle: { it: 'Punto di sella', en: 'Saddle point' },
  howToRead: {
    it: 'Le linee sono curve di livello di f: lungo ciascuna la funzione ha lo stesso valore (viola scuro = valori bassi, giallo = alti). Il gradiente è perpendicolare alle curve e punta verso l’alto, quindi ogni passo va nella direzione opposta, di lunghezza proporzionale a η e alla pendenza. Più le curve sono vicine, più il terreno è ripido. Il grafico sotto mostra la loss a ogni passo: una discesa regolare significa convergenza, una risalita significa divergenza.',
    en: 'The lines are contour lines of f: along each one the function has the same value (dark purple = low values, yellow = high). The gradient is perpendicular to the lines and points uphill, so every step goes the opposite way, with a length proportional to η and to the slope. The closer the lines, the steeper the terrain. The chart below shows the loss at every step: a smooth decline means convergence, a climb means divergence.',
  },
  outcome: {
    converged: {
      label: { it: 'Convergenza', en: 'Converged' },
      hint: {
        it: 'Il gradiente è praticamente nullo: il punto si è fermato dopo {n} passi.',
        en: 'The gradient is practically zero: the point stopped after {n} steps.',
      },
    },
    slow: {
      label: { it: 'Troppo lento', en: 'Too slow' },
      hint: {
        it: 'Dopo {n} passi il punto sta ancora scendendo: prova un η più grande.',
        en: 'After {n} steps the point is still descending: try a larger η.',
      },
    },
    oscillating: {
      label: { it: 'Oscillazione', en: 'Oscillating' },
      hint: {
        it: 'Dopo {n} passi il punto rimbalza ancora avanti e indietro: η è vicino al limite di stabilità 2/λ (o poco oltre). Se η è appena sotto il limite le oscillazioni si smorzano, ma molto lentamente.',
        en: 'After {n} steps the point is still bouncing back and forth: η is close to the stability limit 2/λ (or just beyond it). Just below the limit the oscillations do shrink, but very slowly.',
      },
    },
    diverged: {
      label: { it: 'Divergenza', en: 'Diverged' },
      hint: {
        it: 'La loss è esplosa dopo {n} passi: η è troppo grande.',
        en: 'The loss blew up after {n} steps: η is too large.',
      },
    },
  } satisfies Record<Outcome, { label: LangText; hint: LangText }>,
  saddleHint: {
    it: 'Il punto si è fermato in una sella: il gradiente è nullo, ma non è un minimo.',
    en: 'The point stopped at a saddle: the gradient is zero, but it is not a minimum.',
  },
} as const;
