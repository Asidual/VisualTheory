import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { DatasetId, GanSettings, GeneratorLossId, Regime } from './model';

/** The settings the learner can change (the dataset belongs to the scenario). */
export interface GanParams {
  lrG: number;
  lrD: number;
  kD: number;
  seed: number;
  headStart: number;
  gLoss: GeneratorLossId;
}

export interface GanPrompt extends GuidedPromptData<GanParams> {
  /** What the run must show at generator step `step`; checked by scenarios.test.ts. */
  expect: { step: number; regime: Regime };
  /** Length of the run started by “Try it”, when shorter than the scenario's. */
  steps?: number;
}

export interface GanScenario extends ScenarioData<GanParams, GanPrompt> {
  dataset: DatasetId;
  /** Length of the run: the lab stops here. */
  steps: number;
}

export const LR_G_RANGE = { min: 0.001, max: 5 } as const;
export const LR_D_RANGE = { min: 0.001, max: 2 } as const;
export const K_RANGE = { min: 1, max: 10 } as const;
export const SEED_RANGE = { min: 1, max: 20 } as const;
export const HEAD_START_RANGE = { min: 0, max: 1000, step: 50 } as const;

export function settingsOf(dataset: DatasetId, params: GanParams): GanSettings {
  return { dataset, ...params };
}

export const scenarios: GanScenario[] = [
  {
    id: 'easy',
    dataset: 'gauss1d',
    steps: 1500,
    title: { it: 'Una gaussiana in 1D', en: 'A 1D Gaussian' },
    description: {
      it: 'I dati reali sono N(3, 0.6²). Il generatore parte vicino a 0 e deve spostarsi e allargarsi fino a coincidere con i dati; il discriminatore prova a distinguere i due. A fine corsa D vale circa 1/2 ovunque.',
      en: 'The real data are N(3, 0.6²). The generator starts near 0 and must move and spread until it matches the data, while the discriminator tries to tell the two apart. At the end D is about 1/2 everywhere.',
    },
    params: { lrG: 0.05, lrD: 0.05, kD: 2, seed: 3, headStart: 0, gLoss: 'nonsaturating' },
    prompts: [
      {
        text: {
          it: 'Premi «Provalo»: il laboratorio riparte da zero e si avvia da solo. Guarda il passo 300 e poi il passo 1500.',
          en: 'Press “Try it”: the lab restarts from zero and starts by itself. Look at step 300 and then at step 1500.',
        },
        apply: {},
        explanation: {
          it: 'Al passo 300 il generatore ha già trovato la posizione (media ≈ 2.87) ma è ancora un picco stretto (deviazione standard ≈ 0.11): sposta prima la massa, allarga dopo. Al passo 1500 la media è 2.96 e la deviazione standard 0.57, vicine a 3 e 0.6, e D vale 0.50 sia sui dati reali sia su quelli generati.',
          en: 'At step 300 the generator has already found the position (mean ≈ 2.87) but is still a narrow spike (standard deviation ≈ 0.11): it moves the mass first and spreads it later. At step 1500 the mean is 2.96 and the standard deviation 0.57, close to 3 and 0.6, and D is 0.50 on both real and generated data.',
        },
        expect: { step: 1500, regime: 'matched' },
      },
      {
        text: {
          it: 'Porta ηD a 0.5, cioè un discriminatore dieci volte più veloce, e premi «Provalo».',
          en: 'Set ηD to 0.5, a discriminator ten times faster, and press “Try it”.',
        },
        apply: { lrD: 0.5 },
        explanation: {
          it: 'Un discriminatore più veloce dà al generatore indicazioni migliori fin dall’inizio: già al passo 100 la media è 2.93, la deviazione standard 0.62 e la divergenza JS 0.03. Con ηD = 0.05 la divergenza JS valeva ancora 0.36 al passo 300 e 0.10 al passo 500.',
          en: 'A faster discriminator gives the generator better guidance from the start: already at step 100 the mean is 2.93, the standard deviation 0.62 and the JS divergence 0.03. With ηD = 0.05 the JS divergence was still 0.36 at step 300 and 0.10 at step 500.',
        },
        expect: { step: 1500, regime: 'matched' },
      },
      {
        text: {
          it: 'Porta ηD a 0.005, un discriminatore dieci volte più lento, e premi «Provalo». Alla fine guarda D sui dati reali e sui generati.',
          en: 'Set ηD to 0.005, a discriminator ten times slower, and press “Try it”. At the end look at D on real and generated data.',
        },
        apply: { lrD: 0.005 },
        explanation: {
          it: 'Al passo 1500 il generatore è ancora un picco stretto (deviazione standard 0.11, divergenza JS 0.28) eppure D vale 0.50 sia sui dati reali sia sui generati. D vicino a 1/2 è una condizione necessaria, non sufficiente: un discriminatore troppo lento non si accorge che le due distribuzioni sono diverse.',
          en: 'At step 1500 the generator is still a narrow spike (standard deviation 0.11, JS divergence 0.28) yet D is 0.50 on both real and generated data. D near 1/2 is necessary, not sufficient: a discriminator that is too slow does not notice that the two distributions differ.',
        },
        expect: { step: 1500, regime: 'learning' },
      },
    ],
  },
  {
    id: 'medium',
    dataset: 'ring8',
    steps: 2000,
    title: { it: 'Otto gaussiane su un anello', en: 'Eight Gaussians on a ring' },
    description: {
      it: 'Dati 2D: otto gaussiane su un cerchio, e un generatore con un solo numero casuale z in ingresso, quindi G(z) disegna una curva nel piano. Con un generatore molto più veloce del discriminatore (ηG = 0.2, ηD = 0.05) copre solo alcuni modi: è il collasso dei modi (mode collapse).',
      en: 'The data are 2D: eight Gaussians on a circle, and a generator that takes a single random number z, so G(z) draws a curve in the plane. With a generator much faster than the discriminator (ηG = 0.2, ηD = 0.05) it covers only some modes: this is mode collapse.',
    },
    params: { lrG: 0.2, lrD: 0.05, kD: 1, seed: 4, headStart: 0, gLoss: 'nonsaturating' },
    prompts: [
      {
        text: {
          it: 'Premi «Provalo» e guarda la riga «Modi» durante la corsa. Che cosa legge al passo 2000?',
          en: 'Press “Try it” and watch the “Modes” row during the run. What does it read at step 2000?',
        },
        apply: {},
        explanation: {
          it: 'Il numero di modi coperti salta su e giù (il generatore passa da un modo all’altro, inseguendo la zona in cui D sbaglia) e al passo 2000 vale 2 su 8: i punti generati si concentrano su due modi opposti, che da soli contengono l’82% dei campioni (44% e 38%), mentre gli altri sei ne hanno meno del 2% ciascuno.',
          en: 'The number of covered modes jumps up and down (the generator hops from mode to mode, chasing the region where D is wrong) and at step 2000 it is 2 out of 8: the generated points concentrate on two opposite modes, which alone hold 82% of the samples (44% and 38%), while each of the other six holds less than 2%.',
        },
        expect: { step: 2000, regime: 'collapsed' },
      },
      {
        text: {
          it: 'Riporta ηG a 0.05, uguale a ηD, e premi «Provalo». Quanti modi copre al passo 2000?',
          en: 'Set ηG back to 0.05, equal to ηD, and press “Try it”. How many modes does it cover at step 2000?',
        },
        apply: { lrG: 0.05 },
        explanation: {
          it: 'Con passi bilanciati il generatore impiega più tempo (a 1500 passi ne copre ancora 3), ma al passo 2000 copre tutti gli 8 modi, ognuno con una quota fra il 3% e l’11% di tutti i campioni (gli altri punti stanno fra un modo e l’altro). Il collasso non è inevitabile: dipende da come generatore e discriminatore procedono insieme.',
          en: 'With balanced steps the generator takes longer (at step 1500 it still covers 3), but at step 2000 it covers all 8 modes, each holding between 3% and 11% of all the samples (the remaining points lie between modes). The collapse is not inevitable: it depends on how generator and discriminator move together.',
        },
        expect: { step: 2000, regime: 'matched' },
      },
      {
        text: {
          it: 'Torna a ηG = 0.2 e cambia solo il seed: porta il seed a 5 e premi «Provalo».',
          en: 'Go back to ηG = 0.2 and change only the seed: set the seed to 5 and press “Try it”.',
        },
        apply: { seed: 5 },
        explanation: {
          it: 'Anche con il seed 5 il generatore collassa su 2 modi, ma sono due modi diversi dai precedenti. Quali modi si perdono dipende dai pesi iniziali e dal rumore; che se ne perdano è una conseguenza dell’inseguimento fra G e D.',
          en: 'With seed 5 the generator also collapses onto 2 modes, but they are different from the previous ones. Which modes get lost depends on the initial weights and on the noise; that some are lost follows from the chase between G and D.',
        },
        expect: { step: 2000, regime: 'collapsed' },
      },
    ],
  },
  {
    id: 'hard',
    dataset: 'gauss1d',
    steps: 2000,
    title: { it: 'Quando l’addestramento si rompe', en: 'When training breaks' },
    description: {
      it: 'Stessi dati dello scenario facile, ma il discriminatore parte con 800 passi di vantaggio e impara molto più in fretta del generatore. Con la loss saturante log(1 − D(G(z))) il generatore non riceve quasi alcun gradiente e resta fermo.',
      en: 'Same data as the easy scenario, but the discriminator starts with an 800-step head start and learns much faster than the generator. With the saturating loss log(1 − D(G(z))) the generator receives almost no gradient and stays put.',
    },
    params: { lrG: 0.01, lrD: 0.5, kD: 2, seed: 8, headStart: 800, gLoss: 'saturating' },
    prompts: [
      {
        text: {
          it: 'Premi «Provalo», aspetta qualche centinaio di passi e guarda ‖∇G‖ e la media dei generati. Poi passa alla loss non saturante.',
          en: 'Press “Try it”, wait a few hundred steps and look at ‖∇G‖ and the mean of the generated points. Then switch to the non-saturating loss.',
        },
        apply: {},
        explanation: {
          it: 'Con la loss saturante D vale 1.00 sui dati reali e meno di 0.001 sui generati, il gradiente del generatore resta intorno a 0.001 e dopo 2000 passi la media dei generati è ancora 0.03: il generatore è bloccato lontano dai dati (media 3). Il picco stretto vicino a 0 praticamente non si muove.',
          en: 'With the saturating loss D is 1.00 on real data and below 0.001 on generated points, the generator gradient stays around 0.001 and after 2000 steps the mean of the generated points is still 0.03: the generator is stuck far from the data (mean 3). The narrow spike near 0 hardly moves.',
        },
        expect: { step: 2000, regime: 'vanishing' },
      },
      {
        text: {
          it: 'Passa alla loss non saturante −log D(G(z)) e premi «Provalo». Quanti passi servono al generatore?',
          en: 'Switch to the non-saturating loss −log D(G(z)) and press “Try it”. How many steps does the generator need?',
        },
        apply: { gLoss: 'nonsaturating' },
        explanation: {
          it: 'Dalla stessa situazione di partenza (stesso D, stessi learning rate) il gradiente del generatore al primo passo vale 8.7 invece di 0.0019, più di 4000 volte tanto, e bastano 50 passi per portare la media dei generati a 3.03. Cambia solo il fattore che moltiplica il gradiente di D: 1 − D invece di D, che qui vale quasi 1 invece di quasi 0.',
          en: 'From the same starting point (same D, same learning rates) the generator gradient at the first step is 8.7 instead of 0.0019, more than 4000 times larger, and 50 steps bring the mean of the generated points to 3.03. Only the factor in front of the gradient of D changes: 1 − D instead of D, which here is close to 1 instead of close to 0.',
        },
        expect: { step: 2000, regime: 'matched' },
      },
      {
        text: {
          it: 'Tieni la loss saturante ma togli il vantaggio a D: ηG = 0.05, ηD = 0.05, kD = 2 e vantaggio 0. Premi «Provalo».',
          en: 'Keep the saturating loss but remove D’s advantage: ηG = 0.05, ηD = 0.05, kD = 2 and head start 0. Press “Try it”.',
        },
        apply: { lrG: 0.05, lrD: 0.05, kD: 2, headStart: 0 },
        explanation: {
          it: 'Se D non è già saturo, D(G(z)) non è vicino a 0 e la loss saturante funziona: la media è già 2.99 al passo 100 e al passo 2000 il generatore è vicino ai dati (media 3.02, deviazione standard 0.58). Il problema della loss saturante compare quando D vince troppo presto, non sempre.',
          en: 'If D is not already saturated, D(G(z)) is not close to 0 and the saturating loss works: the mean is already 2.99 at step 100 and at step 2000 the generator is close to the data (mean 3.02, standard deviation 0.58). The problem of the saturating loss appears when D wins too early, not always.',
        },
        expect: { step: 2000, regime: 'matched' },
      },
      {
        text: {
          it: 'Ora un’oscillazione: ηG = 3, ηD = 0.01, kD = 1, vantaggio 0 e loss non saturante. Premi «Provalo»: questa corsa si ferma al passo 1500.',
          en: 'Now an oscillation: ηG = 3, ηD = 0.01, kD = 1, head start 0 and the non-saturating loss. Press “Try it”: this run stops at step 1500.',
        },
        apply: { lrG: 3, lrD: 0.01, kD: 1, headStart: 0, gLoss: 'nonsaturating' },
        explanation: {
          it: 'Un generatore molto più veloce di D si schiaccia in un picco stretto e salta avanti e indietro attorno ai dati: dal passo 800 al passo 1500 la media dei generati oscilla fra 1.7 e 4.3 senza fermarsi, e D la insegue senza mai raggiungerla.',
          en: 'A generator much faster than D squeezes into a narrow spike and jumps back and forth around the data: from step 800 to step 1500 the mean of the generated points swings between 1.7 and 4.3 without settling, and D chases it without ever catching up.',
        },
        expect: { step: 1500, regime: 'oscillating' },
        steps: 1500,
      },
    ],
  },
];

export function getScenario(id: ScenarioId): GanScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario ${id}`);
  return found;
}
