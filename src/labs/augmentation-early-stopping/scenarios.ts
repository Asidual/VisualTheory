import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';

/** All the knobs of the lab: the first group belongs to the augmentation view, the second to early stopping. */
export interface LabParams {
  // Augmentation view
  /** Index (0..99, class by class: 10 per digit) of the picture. */
  picture: number;
  /** Number of the draw: "draw again" adds 1. */
  seed: number;
  rotation: number;
  shift: number;
  /** Maximum relative zoom, in percent. */
  scale: number;
  flip: boolean;
  halfTurn: boolean;
  noise: number;
  cutout: number;
  // Early-stopping view
  patience: number;
  minDelta: number;
  /** Standard deviation of the input jitter. */
  sigma: number;
  /** Noisy copies per training point. */
  copies: number;
  eta: number;
}

export type View = 'aug' | 'early';

export interface LabPrompt extends GuidedPromptData<LabParams> {
  /** What the learner must see; the numbers are checked by scenarios.test.ts. */
  expect:
    | { view: 'aug'; kept: number; swapped: number; lost: number; badge: 'all' | 'some' | 'most' }
    | { view: 'early'; best: number; stop: number; stopped: boolean };
}

export interface LabScenario extends ScenarioData<LabParams, LabPrompt> {
  view: View;
  /** Training sample of the early-stopping view: number of points and seed. */
  data: { n: number; seed: number };
}

export const RANGES = {
  rotation: { min: 0, max: 180, step: 5 },
  shift: { min: 0, max: 8, step: 1 },
  scale: { min: 0, max: 50, step: 5 },
  noise: { min: 0, max: 0.5, step: 0.05 },
  cutout: { min: 0, max: 20, step: 2 },
  patience: { min: 1, max: 60, step: 1 },
  minDelta: { min: 0, max: 0.01, step: 0.001 },
  sigma: { min: 0, max: 0.2, step: 0.01 },
  copies: { min: 0, max: 12, step: 1 },
  eta: { min: 0.1, max: 0.6, step: 0.05 },
} as const;

/** Number of copies drawn in the augmentation view. */
export const COPIES_SHOWN = 12;

const earlyDefaults = { patience: 20, minDelta: 0, sigma: 0.1, copies: 0, eta: 0.3 } as const;
const augDefaults = {
  picture: 60,
  seed: 1,
  rotation: 15,
  shift: 2,
  scale: 10,
  flip: false,
  halfTurn: false,
  noise: 0.1,
  cutout: 0,
} as const;

export const scenarios: LabScenario[] = [
  {
    id: 'easy',
    view: 'aug',
    data: { n: 12, seed: 20 },
    title: { it: 'La galleria delle copie', en: 'The gallery of copies' },
    description: {
      it: 'Una cifra di MNIST e dodici copie ottenute con trasformazioni casuali. Con rotazioni lievi, piccoli spostamenti e un po’ di rumore ogni copia è ancora la stessa cifra. Una trasformazione è valida solo se l’etichetta resta giusta: scopri quali lo sono, cifra per cifra.',
      en: 'One MNIST digit and twelve copies made with random transformations. With slight rotations, small shifts and a little noise every copy is still the same digit. A transformation is valid only if the label stays right: find out which ones are, digit by digit.',
    },
    params: { ...augDefaults, ...earlyDefaults },
    prompts: [
      {
        text: { it: 'Accendi «Sottosopra» (la cifra è un 6).', en: 'Turn “Upside down” on (the digit is a 6).' },
        apply: { halfTurn: true },
        explanation: {
          it: 'Delle 12 copie 4 restano dritte e mantengono l’etichetta, mentre 8 sono capovolte e un 6 capovolto è un 9: 8 copie «→ 9». Se le addestrassi con l’etichetta 6 insegneresti alla rete a chiamare 6 una cifra che è un 9.',
          en: 'Of the 12 copies 4 stay upright and keep the label, while 8 are turned over and an upside-down 6 is a 9: 8 copies “→ 9”. If you trained on them with the label 6 you would teach the network to call a 9 a 6.',
        },
        expect: { view: 'aug', kept: 4, swapped: 8, lost: 0, badge: 'most' },
      },
      {
        text: { it: 'Passa a un 2 e accendi lo specchio.', en: 'Switch to a 2 and turn the mirror on.' },
        apply: { picture: 20, flip: true },
        explanation: {
          it: 'Circa metà delle copie è riflessa: 5 su 12 non sono più cifre, perché un 2 allo specchio non è un 2 (e nemmeno un’altra cifra). Le altre 7 sono intatte.',
          en: 'About half of the copies are mirrored: 5 of 12 are no longer digits, because a mirrored 2 is not a 2 (nor any other digit). The other 7 are intact.',
        },
        expect: { view: 'aug', kept: 7, swapped: 0, lost: 5, badge: 'some' },
      },
      {
        text: { it: 'Passa a un 8 con lo specchio acceso.', en: 'Switch to an 8 with the mirror on.' },
        apply: { picture: 80, flip: true },
        explanation: {
          it: 'Un 8 riflesso è ancora un 8: tutte e 12 le copie mantengono l’etichetta. Lo stesso vale per 0 e 1. Lo specchio è un’invarianza per alcune cifre e un errore per altre: dipende dal problema, non dalla trasformazione.',
          en: 'A mirrored 8 is still an 8: all 12 copies keep the label. The same holds for 0 and 1. The mirror is an invariance for some digits and an error for others: it depends on the problem, not on the transformation.',
        },
        expect: { view: 'aug', kept: 12, swapped: 0, lost: 0, badge: 'all' },
      },
      {
        text: { it: 'Passa a un 7 e porta il cutout a 14 px.', en: 'Switch to a 7 and set the cutout to 14 px.' },
        apply: { picture: 70, cutout: 14 },
        explanation: {
          it: 'Un quadrato di 14 px cancella a caso una parte della cifra: in 6 copie su 12 sparisce più del 30% dell’inchiostro e la copia non è più valida; nelle altre 6 la cifra si legge ancora. Un cutout piccolo regolarizza, uno troppo grande distrugge l’etichetta.',
          en: 'A 14 px square erases a random part of the digit: in 6 of 12 copies more than 30% of the ink disappears and the copy is no longer valid; in the other 6 the digit is still readable. A small cutout regularizes, one that is too big destroys the label.',
        },
        expect: { view: 'aug', kept: 6, swapped: 0, lost: 6, badge: 'some' },
      },
    ],
  },
  {
    id: 'medium',
    view: 'early',
    data: { n: 12, seed: 20 },
    title: { it: 'Quando fermarsi', en: 'When to stop' },
    description: {
      it: 'Dodici punti con rumore σ = 0.3 e un polinomio di grado 11 addestrato con la discesa del gradiente da θ = 0. La loss di addestramento scende sempre; quella di validazione scende, tocca un minimo e risale. La pazienza decide quante epoche aspettare dopo l’ultimo miglioramento prima di fermarsi.',
      en: 'Twelve points with noise σ = 0.3 and a degree-11 polynomial trained by gradient descent from θ = 0. The training loss always falls; the validation loss falls, reaches a minimum and rises. The patience decides how many epochs to wait after the last improvement before stopping.',
    },
    params: { ...augDefaults, ...earlyDefaults },
    prompts: [
      {
        text: { it: 'Abbassa la pazienza a 5.', en: 'Lower the patience to 5.' },
        apply: { patience: 5 },
        explanation: {
          it: 'Il minimo è all’epoca 116 in entrambi i casi, e i pesi ripristinati sono gli stessi (loss di validazione 0.1075). Cambia solo l’epoca di stop: 121 invece di 136, cioè sempre migliore + pazienza. Una pazienza maggiore costa epoche, non qualità, finché la curva è liscia.',
          en: 'The minimum is at epoch 116 in both cases, and the restored weights are the same (validation loss 0.1075). Only the stop epoch changes: 121 instead of 136, always best + patience. A larger patience costs epochs, not quality, as long as the curve is smooth.',
        },
        expect: { view: 'early', best: 116, stop: 121, stopped: true },
      },
      {
        text: { it: 'Raddoppia il learning rate: portalo a 0.6.', en: 'Double the learning rate: set it to 0.6.' },
        apply: { eta: 0.6 },
        explanation: {
          it: 'L’epoca migliore passa da 116 a 58 e lo stop da 136 a 78: il tempo di addestramento conta (quasi) solo attraverso il prodotto ηt, quindi con η doppio ogni stadio arriva in circa metà delle epoche. La loss di validazione al minimo è la stessa (0.1074).',
          en: 'The best epoch goes from 116 to 58 and the stop from 136 to 78: training time (almost) only matters through the product ηt, so with double η every stage arrives in about half the epochs. The validation loss at the minimum is the same (0.1074).',
        },
        expect: { view: 'early', best: 58, stop: 78, stopped: true },
      },
      {
        text: { it: 'Porta la soglia di miglioramento Δ a 0.002.', en: 'Set the improvement threshold Δ to 0.002.' },
        apply: { minDelta: 0.002 },
        explanation: {
          it: 'Vicino al minimo la curva è quasi piatta: i miglioramenti sotto 0.002 non contano più. L’ultimo miglioramento «vero» è all’epoca 96 e il training si ferma alla 116 invece che alla 136, perdendo solo 0.0015 di loss di validazione (0.1090 invece di 0.1075).',
          en: 'Near the minimum the curve is almost flat: improvements below 0.002 no longer count. The last “real” improvement is at epoch 96 and training stops at 116 instead of 136, losing only 0.0015 of validation loss (0.1090 instead of 0.1075).',
        },
        expect: { view: 'early', best: 96, stop: 116, stopped: true },
      },
    ],
  },
  {
    id: 'hard',
    view: 'early',
    data: { n: 8, seed: 77 },
    title: { it: 'Pochi dati', en: 'Few data points' },
    description: {
      it: 'Solo 8 punti: la loss di validazione ha una piccola gobba nelle prime epoche. Con una pazienza troppo piccola l’addestramento si ferma sulla gobba, molto prima del vero minimo. Poi prova l’aumentazione con rumore sugli ingressi: con tanti dati finti in più il minimo scende e la curva smette di risalire.',
      en: 'Only 8 points: the validation loss has a small bump in the first epochs. With too small a patience training stops on the bump, long before the true minimum. Then try augmentation with input noise: with many extra fake data points the minimum goes down and the curve stops rising.',
    },
    params: { ...augDefaults, ...earlyDefaults, patience: 3 },
    prompts: [
      {
        text: { it: 'Porta la pazienza a 25.', en: 'Set the patience to 25.' },
        apply: { patience: 25 },
        explanation: {
          it: 'Con pazienza 3 l’addestramento si fermava all’epoca 7 e ripristinava l’epoca 4 (loss di validazione 0.2484), cioè la gobba. Con pazienza 25 la gobba viene superata: il minimo è all’epoca 68 (0.1703) e lo stop alla 93.',
          en: 'With patience 3 training stopped at epoch 7 and restored epoch 4 (validation loss 0.2484), that is the bump. With patience 25 the bump is passed: the minimum is at epoch 68 (0.1703) and the stop at 93.',
        },
        expect: { view: 'early', best: 68, stop: 93, stopped: true },
      },
      {
        text: {
          it: 'Pazienza 25, aumentazione con k = 10 copie e σₓ = 0.2.',
          en: 'Patience 25, augmentation with k = 10 copies and σₓ = 0.2.',
        },
        apply: { patience: 25, copies: 10, sigma: 0.2 },
        explanation: {
          it: 'Con 80 copie rumorose in più (10 per ognuno degli 8 punti) la validazione migliora ancora per tutte le 500 epoche: il minimo è l’ultima epoca (0.1325, contro 0.1703 senza aumentazione, cioè -22%) e la pazienza non si esaurisce mai. L’aumentazione ha regolarizzato così tanto che non c’è più overfitting da cui scappare.',
          en: 'With 80 extra noisy copies (10 for each of the 8 points) the validation keeps improving for all 500 epochs: the minimum is the last epoch (0.1325, against 0.1703 without augmentation, that is -22%) and the patience is never used up. The augmentation regularized so much that there is no overfitting left to escape.',
        },
        expect: { view: 'early', best: 500, stop: 500, stopped: false },
      },
      {
        text: {
          it: 'Pazienza 25, k = 10 copie e σₓ = 0.1.',
          en: 'Patience 25, k = 10 copies and σₓ = 0.1.',
        },
        apply: { patience: 25, copies: 10, sigma: 0.1 },
        explanation: {
          it: 'Con un rumore più piccolo il minimo è vicino a quello di prima (epoca 63, 0.1437 contro 0.1703), ma cambia la coda: alla fine dell’addestramento la validazione resta 0.1439 invece di salire a 0.2908. L’aumentazione rende l’errore molto meno sensibile al momento in cui ci si ferma.',
          en: 'With smaller noise the minimum is close to the previous one (epoch 63, 0.1437 against 0.1703), but the tail changes: at the end of training the validation stays at 0.1439 instead of rising to 0.2908. Augmentation makes the error much less sensitive to when you stop.',
        },
        expect: { view: 'early', best: 63, stop: 88, stopped: true },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): LabScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
