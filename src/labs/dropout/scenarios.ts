import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { Verdict } from './model';

export interface DropoutParams {
  /** Dropout probability p. */
  p: number;
  /** true: inverted dropout (scaling 1/(1 − p) applied while training); false: the scaling is forgotten. */
  scaled: boolean;
}

export interface DropoutPrompt extends GuidedPromptData<DropoutParams> {
  /** What the learner must see at the end of training; the numeric claims are checked by scenarios.test.ts. */
  expect: { verdict: Verdict };
}

export type DropoutScenario = ScenarioData<DropoutParams, DropoutPrompt>;

export const P_RANGE = { min: 0, max: 0.8, step: 0.05 } as const;

export const scenarios: DropoutScenario[] = [
  {
    id: 'easy',
    title: { it: 'Memorizzare o generalizzare', en: 'Memorize or generalize' },
    description: {
      it: 'Dodici punti rumorosi e una rete con due strati nascosti da 32 unità. Con p = 0 la rete passa quasi per tutti i punti, ma sbaglia sui dati nuovi. Accendi il dropout e guarda il gap tra le due loss.',
      en: 'Twelve noisy points and a network with two hidden layers of 32 units. With p = 0 the network passes almost through every point, but it is wrong on new data. Switch dropout on and watch the gap between the two losses.',
    },
    params: { p: 0, scaled: true },
    prompts: [
      {
        text: { it: 'Porta p a 0.5.', en: 'Set p to 0.5.' },
        apply: { p: 0.5 },
        explanation: {
          it: 'Il gap tra loss di validazione e di addestramento scende da circa 0.46 a circa 0.05. La loss di addestramento sale (da 0.004 a 0.07) perché la rete non può più memorizzare il rumore, e quella di validazione scende da 0.46 a 0.12. Il dropout non migliora l’adattamento ai dati già visti: migliora la generalizzazione.',
          en: 'The gap between validation and training loss falls from about 0.46 to about 0.05. The training loss rises (from 0.004 to 0.07) because the network can no longer memorize the noise, and the validation loss falls from 0.46 to 0.12. Dropout does not improve the fit to the data already seen: it improves generalization.',
        },
        expect: { verdict: 'good' },
      },
      {
        text: { it: 'Prova solo p = 0.1.', en: 'Try just p = 0.1.' },
        apply: { p: 0.1 },
        explanation: {
          it: 'Anche un dropout leggero pesa molto in questo campione: la loss di validazione passa da 0.46 a circa 0.18. Attenzione: con soli 12 punti i numeri dipendono dal campione, e il miglioramento non è garantito per ogni campione.',
          en: 'Even light dropout matters a lot on this sample: the validation loss goes from 0.46 to about 0.18. Be careful: with only 12 points the numbers depend on the sample, and the improvement is not guaranteed for every sample.',
        },
        expect: { verdict: 'good' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Dimenticare la scalatura', en: 'Forgetting the scaling' },
    description: {
      it: 'Stessa rete con p = 0.5. In addestramento ogni unità rimasta accesa viene moltiplicata per 1/(1−p) = 2 (inverted dropout). Che cosa succede se togli la scalatura e poi usi la rete con tutte le unità accese?',
      en: 'The same network with p = 0.5. During training every unit that stays on is multiplied by 1/(1−p) = 2 (inverted dropout). What happens if you remove the scaling and then use the network with all units on?',
    },
    params: { p: 0.5, scaled: true },
    prompts: [
      {
        text: { it: 'Dimentica la scalatura (p resta 0.5).', en: 'Forget the scaling (p stays 0.5).' },
        apply: { scaled: false },
        explanation: {
          it: 'In addestramento ogni strato nascosto vede in media metà delle attivazioni, in inferenza le vede tutte: i segnali sono circa 2 volte più grandi per strato, fino a circa 4 volte all’uscita. La loss con dropout spento sale a circa 0.84, mentre quella che Adam minimizza (dropout acceso) resta circa 0.11: addestramento e inferenza non coincidono più. La loss di validazione passa da 0.12 a 1.27.',
          en: 'During training every hidden layer sees on average half of the activations, at inference it sees all of them: the signals are about 2 times larger per layer, up to about 4 times at the output. The loss with dropout off rises to about 0.84, while the one Adam minimizes (dropout on) stays at about 0.11: training and inference no longer agree. The validation loss goes from 0.12 to 1.27.',
        },
        expect: { verdict: 'mismatch' },
      },
      {
        text: { it: 'Senza scalatura, riduci p a 0.2.', en: 'With the scaling forgotten, lower p to 0.2.' },
        apply: { p: 0.2, scaled: false },
        explanation: {
          it: 'Il fattore per strato scende da 2 a 1/(1−0.2) = 1.25: la loss di validazione cala da 1.27 a circa 0.20. Resta peggiore di quella con la scalatura (circa 0.13), e il danno cresce con p.',
          en: 'The per-layer factor falls from 2 to 1/(1−0.2) = 1.25: the validation loss drops from 1.27 to about 0.20. It stays worse than the one with the scaling (about 0.13), and the damage grows with p.',
        },
        expect: { verdict: 'good' },
      },
      {
        text: { it: 'Senza scalatura, porta p a 0.8.', en: 'With the scaling forgotten, set p to 0.8.' },
        apply: { p: 0.8, scaled: false },
        explanation: {
          it: 'Il fattore per strato è 1/(1−0.8) = 5, fino a circa 25 all’uscita: le predizioni sono enormemente più grandi dei dati (loss di validazione oltre 50) e la curva esce dal riquadro.',
          en: 'The per-layer factor is 1/(1−0.8) = 5, up to about 25 at the output: the predictions are enormously larger than the data (validation loss above 50) and the curve leaves the frame.',
        },
        expect: { verdict: 'mismatch' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Troppo dropout', en: 'Too much dropout' },
    description: {
      it: 'Con p = 0.8 restano accese in media solo 6 unità su 32 per strato: a ogni passo la rete è ridotta a una versione minuscola di sé stessa e non riesce nemmeno a imparare i dati di addestramento.',
      en: 'With p = 0.8 only about 6 of the 32 units per layer stay on: at every step the network is reduced to a tiny version of itself and cannot even learn the training data.',
    },
    params: { p: 0.8, scaled: true },
    prompts: [
      {
        text: { it: 'Porta p a 0.5.', en: 'Set p to 0.5.' },
        apply: { p: 0.5 },
        explanation: {
          it: 'La loss di addestramento scende da 0.35 a circa 0.07 e quella di validazione da 0.39 a 0.12: con metà delle unità accese la rete ha abbastanza capacità per seguire il segnale, ma non per memorizzare il rumore.',
          en: 'The training loss falls from 0.35 to about 0.07 and the validation loss from 0.39 to 0.12: with half of the units on the network has enough capacity to follow the signal, but not to memorize the noise.',
        },
        expect: { verdict: 'good' },
      },
      {
        text: { it: 'Prova p = 0.65.', en: 'Try p = 0.65.' },
        apply: { p: 0.65 },
        explanation: {
          it: 'È a metà strada: la loss di addestramento (circa 0.16) è già sopra il rumore irriducibile σ² = 0.09, quindi la rete non segue più nemmeno i punti che vede. Il gap è piccolo, ma per il motivo sbagliato: entrambe le loss sono alte.',
          en: 'It is halfway: the training loss (about 0.16) is already above the irreducible noise σ² = 0.09, so the network no longer follows even the points it sees. The gap is small, but for the wrong reason: both losses are high.',
        },
        expect: { verdict: 'underfit' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): DropoutScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
