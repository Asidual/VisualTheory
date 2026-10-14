import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { PresetId, QualityLevel, Sampler, ScheduleKind } from './model';

export type View = 'forward' | 'reverse';

export interface DiffusionParams {
  view: View;
  preset: PresetId;
  schedule: ScheduleKind;
  sampler: Sampler;
  /** Index into STEP_CHOICES: the number of sampling steps N. */
  stepsIndex: number;
  /** Timestep of the forward view, 0..T. */
  t: number;
  showScore: boolean;
  /** Where the reverse run sits after the params are loaded: 0 = pure noise, 1 = finished samples. */
  progress: number;
}

export interface DiffusionPrompt extends GuidedPromptData<DiffusionParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    /** Forward view: range of abar_t at the prompt's timestep. */
    abar?: [min: number, max: number];
    /** Reverse view: quality verdict and share of samples within 3 sigma of a mode, after the last step. */
    level?: QualityLevel;
    share?: [min: number, max: number];
    /** Reverse view: denoiser calls. */
    calls?: number;
    /** Reverse view: range of the mean distance of the samples from the origin (the ring has radius 1). */
    meanRadius?: [min: number, max: number];
    /** Reverse view: total path length of the highlighted points, range. */
    pathLength?: [min: number, max: number];
    /** The score at the checked points points toward the center of the noised data. */
    scoreTowardsCenter?: boolean;
  };
}

export type DiffusionScenario = ScenarioData<DiffusionParams, DiffusionPrompt>;

export const T_RANGE = { min: 0, max: 1000 } as const;

const base: DiffusionParams = {
  view: 'forward',
  preset: 'ring',
  schedule: 'linear',
  sampler: 'ddpm',
  stepsIndex: 4,
  t: 250,
  showScore: false,
  progress: 1,
};

export const scenarios: DiffusionScenario[] = [
  {
    id: 'easy',
    title: { it: 'Dai dati al rumore', en: 'From data to noise' },
    description: {
      it: 'Il processo in avanti sporca i dati un po’ alla volta: ogni punto diventa una miscela di segnale e di rumore, con lo stesso rumore fissato in partenza. Muovi t e guarda l’anello di 8 gaussiane dissolversi in una nuvola gaussiana. Tra i valori accanto trovi x₀, ε e xₜ del punto 1.',
      en: 'The forward process dirties the data a little at a time: each point becomes a mix of signal and noise, always using the same noise drawn at the start. Move t and watch the ring of 8 Gaussians dissolve into a Gaussian cloud. The readout shows x₀, ε and xₜ of point 1.',
    },
    params: { ...base, view: 'forward', t: 250, progress: 1 },
    prompts: [
      {
        text: { it: 'Porta t a 100 e guarda l’anello.', en: 'Move t to 100 and look at the ring.' },
        apply: { t: 100 },
        explanation: {
          it: 'Con t = 100 resta il 89.7% del segnale (ᾱ = 0.897): √ᾱ = 0.947 pesa il dato e √(1 − ᾱ) = 0.321 pesa il rumore. L’anello è ancora riconoscibile, solo sfocato.',
          en: 'At t = 100, ᾱ = 0.897 of the signal is left: √ᾱ = 0.947 weighs the data and √(1 − ᾱ) = 0.321 weighs the noise. The ring is still recognizable, just blurred.',
        },
        expect: { abar: [0.89, 0.9] },
      },
      {
        text: { it: 'Porta t a 500.', en: 'Move t to 500.' },
        apply: { t: 500 },
        explanation: {
          it: 'Qui ᾱ = 0.0786: √ᾱ = 0.280 contro √(1 − ᾱ) = 0.960. Il rumore domina e l’anello si intravede appena. Guarda xₜ del punto 1: è quasi tutto ε.',
          en: 'Here ᾱ = 0.0786: √ᾱ = 0.280 against √(1 − ᾱ) = 0.960. Noise dominates and the ring is barely visible. Look at xₜ of point 1: it is almost all ε.',
        },
        expect: { abar: [0.078, 0.079] },
      },
      {
        text: { it: 'Porta t a 1000, il massimo.', en: 'Move t to 1000, the maximum.' },
        apply: { t: 1000 },
        explanation: {
          it: 'ᾱ = 0.00004: il segnale è sparito (√ᾱ = 0.006) e xₜ ≈ ε, una gaussiana standard. La nuvola non ricorda più i dati: è il punto da cui parte il processo inverso.',
          en: 'ᾱ = 0.00004: the signal is gone (√ᾱ = 0.006) and xₜ ≈ ε, a standard Gaussian. The cloud no longer remembers the data: this is where the reverse process starts.',
        },
        expect: { abar: [3e-5, 5e-5] },
      },
      {
        text: { it: 'Passa allo schedule coseno con t = 500.', en: 'Switch to the cosine schedule with t = 500.' },
        apply: { schedule: 'cosine', t: 500 },
        explanation: {
          it: 'Il coseno distrugge il segnale più lentamente: a t = 500 resta ᾱ = 0.494 invece di 0.0786 (lineare). L’anello è ancora ben visibile.',
          en: 'The cosine schedule destroys the signal more slowly: at t = 500 it keeps ᾱ = 0.494 instead of 0.0786 (linear). The ring is still clearly visible.',
        },
        expect: { abar: [0.49, 0.5] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Dal rumore ai dati', en: 'From noise to data' },
    description: {
      it: 'Si parte da rumore puro e si applica 100 volte il denoiser ideale. Sposta il cursore del passo k o premi Play: la nuvola si raccoglie sulle 8 gaussiane. I 4 punti numerati lasciano la loro traiettoria.',
      en: 'We start from pure noise and apply the ideal denoiser 100 times. Move the step slider k or press Play: the cloud gathers on the 8 Gaussians. The 4 numbered points leave their trajectory behind.',
    },
    params: { ...base, view: 'reverse', stepsIndex: 4, sampler: 'ddpm', progress: 0.5 },
    prompts: [
      {
        text: { it: 'Passa a DDIM e guarda le traiettorie complete.', en: 'Switch to DDIM and look at the complete trajectories.' },
        apply: { sampler: 'ddim', progress: 1 },
        explanation: {
          it: 'DDIM non aggiunge rumore a ogni passo: i 4 punti evidenziati percorrono in tutto circa 2 unità, contro circa 145 con DDPM, che cammina a caso mentre scende. I campioni finali sono comunque il 99% entro 3σ da un modo.',
          en: 'DDIM adds no noise at each step: the 4 highlighted points travel about 2 units in total, against about 145 with DDPM, which wanders randomly while it descends. The final samples are still 99% within 3σ of a mode.',
        },
        expect: { level: 'good', share: [0.97, 1], calls: 100, pathLength: [1.5, 3] },
      },
      {
        text: { it: 'Attiva il campo dello score a metà percorso (t = 500).', en: 'Turn on the score field halfway (t = 500).' },
        apply: { showScore: true, progress: 0.5 },
        explanation: {
          it: 'Le frecce sono ∇ log qₜ(x), la direzione in cui i dati rumorosi diventano più probabili (lunghezza compressa). A t = 500 il campo è ampio e liscio e punta verso il centro; più avanti si divide in bacini, uno per gaussiana.',
          en: 'The arrows are ∇ log qₜ(x), the direction in which the noisy data become more likely (length compressed). At t = 500 the field is wide and smooth and points toward the center; later it splits into basins, one per Gaussian.',
        },
        expect: { scoreTowardsCenter: true },
      },
      {
        text: { it: 'Prova il preset smiley con DDIM.', en: 'Try the smiley preset with DDIM.' },
        apply: { preset: 'smiley', sampler: 'ddim', progress: 1 },
        explanation: {
          it: '21 gaussiane piccole disegnano il volto. Con 100 passi DDIM ne ricostruisce la forma: il 98.7% dei campioni cade entro 3σ da un modo.',
          en: '21 small Gaussians draw the face. With 100 steps DDIM rebuilds its shape: 98.7% of the samples land within 3σ of a mode.',
        },
        expect: { level: 'good', share: [0.97, 1], calls: 100 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Pochi passi o molti?', en: 'Few steps or many?' },
    description: {
      it: 'Ogni passo costa una chiamata al denoiser (NFE). Qui si parte da DDPM con 10 passi: i campioni sono sfocati, spesso tra due gaussiane. Quanti passi servono, e cosa aiuta di più: il campionatore, lo schedule o il numero di passi?',
      en: 'Every step costs one denoiser call (NFE). We start from DDPM with 10 steps: the samples are blurry, often between two Gaussians. How many steps do you need, and what helps most: the sampler, the schedule or the number of steps?',
    },
    params: { ...base, view: 'reverse', stepsIndex: 1, sampler: 'ddpm', progress: 1 },
    prompts: [
      {
        text: { it: 'Riduci i passi a 5.', en: 'Reduce the steps to 5.' },
        apply: { stepsIndex: 0 },
        explanation: {
          it: 'L’ultimo salto va da t = 200 a 0 e il denoiser ideale restituisce la media E[x₀ | xₜ], che cade tra le gaussiane vicine: il raggio medio dei campioni scende a 0.61 invece di 1 e solo il 10% sta entro 3σ da un modo.',
          en: 'The last jump goes from t = 200 to 0 and the ideal denoiser returns the mean E[x₀ | xₜ], which falls between neighboring Gaussians: the mean radius of the samples drops to 0.61 instead of 1 and only 10% are within 3σ of a mode.',
        },
        expect: { level: 'poor', share: [0.05, 0.2], calls: 5, meanRadius: [0.55, 0.68] },
      },
      {
        text: { it: 'Passa a DDIM con gli stessi 10 passi.', en: 'Switch to DDIM with the same 10 steps.' },
        apply: { sampler: 'ddim' },
        explanation: {
          it: 'Un po’ meglio (67% invece di 59%) ma ancora sfocato: con il denoiser ideale e solo 2 dimensioni il collo di bottiglia è l’ultimo salto, non il campionatore. Nei modelli reali di immagini il vantaggio di DDIM con pochi passi è più netto.',
          en: 'A little better (67% instead of 59%) but still blurry: with the ideal denoiser and only 2 dimensions the bottleneck is the last jump, not the sampler. In real image models the advantage of DDIM with few steps is larger.',
        },
        expect: { level: 'blurry', share: [0.6, 0.75], calls: 10 },
      },
      {
        text: { it: 'Passa allo schedule coseno, sempre con DDPM e 10 passi.', en: 'Switch to the cosine schedule, still DDPM with 10 steps.' },
        apply: { schedule: 'cosine' },
        explanation: {
          it: 'Qui lo schedule conta più del campionatore: l’ultimo salto parte da t = 100, dove il coseno conserva ᾱ = 0.972 (lineare: 0.897). C’è meno rumore da togliere in un colpo solo e l’88% dei campioni è entro 3σ.',
          en: 'Here the schedule matters more than the sampler: the last jump starts at t = 100, where the cosine keeps ᾱ = 0.972 (linear: 0.897). There is less noise to remove in one go and 88% of the samples are within 3σ.',
        },
        expect: { level: 'good', share: [0.85, 0.92], calls: 10 },
      },
      {
        text: { it: 'Aumenta i passi a 50.', en: 'Raise the steps to 50.' },
        apply: { stepsIndex: 3 },
        explanation: {
          it: 'Con 50 chiamate il 98.7% dei campioni è entro 3σ. Con 1000 passi non va meglio in modo percepibile (circa 100%), ma costa 20 volte di più: oltre un certo numero di passi si paga e basta.',
          en: 'With 50 calls, 98.7% of the samples are within 3σ. With 1000 steps it is not noticeably better (about 100%) but costs 20 times more: beyond a certain number of steps you only pay.',
        },
        expect: { level: 'good', share: [0.97, 1], calls: 50 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): DiffusionScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
