import type { Lang, LangText } from '../../i18n';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // Controls
  viewGroup: { it: 'Vista', en: 'View' },
  viewForward: { it: 'In avanti', en: 'Forward' },
  viewReverse: { it: 'Inverso', en: 'Reverse' },
  presetGroup: { it: 'Dati', en: 'Data' },
  presetTwo: { it: 'Due blob', en: 'Two blobs' },
  presetRing: { it: 'Anello', en: 'Ring' },
  presetSmiley: { it: 'Smiley', en: 'Smiley' },
  scheduleGroup: { it: 'Schedule del rumore', en: 'Noise schedule' },
  scheduleLinear: { it: 'Lineare', en: 'Linear' },
  scheduleCosine: { it: 'Coseno', en: 'Cosine' },
  samplerGroup: { it: 'Campionatore', en: 'Sampler' },
  timestep: { it: 'Timestep t', en: 'Timestep t' },
  stepsSlider: { it: 'Passi di campionamento N', en: 'Sampling steps N' },
  reverseStep: { it: 'Passo inverso k', en: 'Reverse step k' },
  showScore: { it: 'Mostra il campo dello score', en: 'Show the score field' },
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori (il punto 1)', en: 'Values (point 1)' },
  readoutTitleReverse: { it: 'Valori al passo corrente', en: 'Values at the current step' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  scheduleTitle: { it: 'Schedule: quanto segnale resta', en: 'Schedule: how much signal is left' },
  scheduleCaption: {
    it: 'Asse verticale: ᾱₜ, da 1 (solo dati) a 0 (solo rumore). Asse orizzontale: il timestep t.',
    en: 'Vertical axis: ᾱₜ, from 1 (data only) to 0 (noise only). Horizontal axis: the timestep t.',
  },

  // Preview
  previewHint: {
    it: 'Muovi t: l’anello di 8 gaussiane si dissolve in rumore.',
    en: 'Move t: the ring of 8 Gaussians dissolves into noise.',
  },

  // Hints under the readouts
  forwardHint: {
    it: 'Il punto 1 evidenziato: x₀ è il dato, ε il rumore fissato in partenza e xₜ = √ᾱ x₀ + √(1 − ᾱ) ε.',
    en: 'Highlighted point 1: x₀ is the data point, ε the noise drawn at the start and xₜ = √ᾱ x₀ + √(1 − ᾱ) ε.',
  },
  reverseHint: {
    it: 'NFE = chiamate al denoiser fatte finora / totali. q ≤ 3σ = quota di campioni entro 3σ da un modo. d media = distanza media dal modo più vicino.',
    en: 'NFE = denoiser calls made so far / in total. q ≤ 3σ = share of samples within 3σ of a mode. mean d = average distance to the nearest mode.',
  },
  qualityShareLabel: { it: 'q ≤ 3σ', en: 'q ≤ 3σ' },

  // Charts
  cloudAriaForward: {
    it: 'Nuvola di {n} punti al timestep t = {t} con schedule {schedule}: ᾱ = {abar}. Il punto 1 si trova in {p}. Cerchi tratteggiati: zone a 3σ attorno ai modi dei dati.',
    en: 'Cloud of {n} points at timestep t = {t} with the {schedule} schedule: ᾱ = {abar}. Point 1 is at {p}. Dashed circles: 3σ zones around the modes of the data.',
  },
  cloudAriaReverse: {
    it: 'Campionamento {sampler} con {steps} passi, passo {k}, timestep {t}: {share} dei {n} punti entro 3σ da un modo. Il punto 1 si trova in {p}.',
    en: '{sampler} sampling with {steps} steps, step {k}, timestep {t}: {share} of the {n} points within 3σ of a mode. Point 1 is at {p}.',
  },
  scheduleAria: {
    it: 'Grafico di ᾱ in funzione del timestep t per gli schedule lineare e coseno; schedule scelto: {schedule}; t = {t}, ᾱ = {abar}.',
    en: 'Chart of ᾱ against the timestep t for the linear and cosine schedules; selected schedule: {schedule}; t = {t}, ᾱ = {abar}.',
  },
  scheduleName: {
    linear: { it: 'lineare', en: 'linear' },
    cosine: { it: 'coseno', en: 'cosine' },
  },

  // Legend
  legendCloud: { it: 'Punti della nuvola', en: 'Points of the cloud' },
  legendRing: { it: 'Zona a 3σ attorno a un modo dei dati', en: '3σ zone around a mode of the data' },
  legendPath: { it: 'Traiettoria dei punti numerati 1–4', en: 'Trajectory of the numbered points 1–4' },
  legendPathDdpm: { it: 'Ultimi {k} passi dei punti numerati 1–4', en: 'Last {k} steps of the numbered points 1–4' },
  legendArrow: { it: 'Score (direzione corretta, lunghezza compressa)', en: 'Score (true direction, compressed length)' },
  legendSelected: { it: 'Schedule scelto', en: 'Selected schedule' },
  legendOther: { it: 'Altro schedule', en: 'Other schedule' },
  howToRead: {
    it: 'Ogni punto è un campione 2D. I cerchi tratteggiati verdi segnano la zona a 3σ attorno a ogni gaussiana dei dati veri. Nella vista «In avanti» i punti si allontanano dal dato x₀ verso il rumore lungo una direzione ε fissa, tanto più quanto è grande t. Nella vista «Inverso» partono dal rumore (k = 0) e a ogni passo il denoiser ideale li sposta verso i cerchi; le linee numerate sono le traiettorie dei punti 1–4 (con DDPM, che aggiunge rumore nuovo a ogni passo, solo gli ultimi passi). Le frecce grigie, se attive, sono lo score al timestep corrente. Il grafico sotto mostra quanto segnale ᾱ resta a ogni t: il pallino indica dove sei.',
    en: 'Each point is a 2D sample. The dashed green circles mark the 3σ zone around each Gaussian of the true data. In the “Forward” view the points move away from the data point x₀ toward noise along a fixed direction ε, the further the larger t is. In the “Reverse” view they start from noise (k = 0) and at each step the ideal denoiser moves them toward the circles; the numbered lines are the trajectories of points 1–4 (with DDPM, which adds fresh noise at every step, only the last steps). The gray arrows, when on, are the score at the current timestep. The chart below shows how much signal ᾱ is left at each t: the dot marks where you are.',
  },

  // Status badge
  forwardStatus: {
    signal: {
      label: { it: 'Il segnale domina', en: 'Signal dominates' },
      hint: {
        it: 'Il dato pesa √ᾱ = {signal} e il rumore √(1 − ᾱ) = {noise}: la struttura è ancora visibile.',
        en: 'The data weighs √ᾱ = {signal} and the noise √(1 − ᾱ) = {noise}: the structure is still visible.',
      },
    },
    mixed: {
      label: { it: 'Segnale e rumore mescolati', en: 'Signal and noise mixed' },
      hint: {
        it: 'Il dato pesa √ᾱ = {signal} e il rumore √(1 − ᾱ) = {noise}: la struttura si sta perdendo.',
        en: 'The data weighs √ᾱ = {signal} and the noise √(1 − ᾱ) = {noise}: the structure is fading.',
      },
    },
    noise: {
      label: { it: 'Quasi solo rumore', en: 'Almost pure noise' },
      hint: {
        it: 'Il dato pesa √ᾱ = {signal} e il rumore √(1 − ᾱ) = {noise}: la nuvola è quasi una gaussiana standard.',
        en: 'The data weighs √ᾱ = {signal} and the noise √(1 − ᾱ) = {noise}: the cloud is almost a standard Gaussian.',
      },
    },
  },
  reverseStatus: {
    good: {
      label: { it: 'Campioni buoni', en: 'Good samples' },
      hint: {
        it: 'A fine corsa il {share} dei punti è entro 3σ da un modo, con {n} chiamate al denoiser.',
        en: 'At the end, {share} of the points are within 3σ of a mode, with {n} denoiser calls.',
      },
    },
    blurry: {
      label: { it: 'Campioni sfocati', en: 'Blurry samples' },
      hint: {
        it: 'A fine corsa solo il {share} dei punti è entro 3σ da un modo ({n} chiamate): molti restano tra due gaussiane.',
        en: 'At the end only {share} of the points are within 3σ of a mode ({n} calls): many stay between two Gaussians.',
      },
    },
    poor: {
      label: { it: 'Campioni sbagliati', en: 'Poor samples' },
      hint: {
        it: 'A fine corsa solo il {share} dei punti è entro 3σ da un modo ({n} chiamate): quasi tutti cadono tra le gaussiane.',
        en: 'At the end only {share} of the points are within 3σ of a mode ({n} calls): almost all fall between the Gaussians.',
      },
    },
  },
} as const satisfies Record<string, unknown>;

export const presetLabel = {
  two: strings.presetTwo,
  ring: strings.presetRing,
  smiley: strings.presetSmiley,
} as const;
