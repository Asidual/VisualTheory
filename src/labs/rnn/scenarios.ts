import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { Params, Regime } from './model';

export type RnnParams = Params;

export interface RnnPrompt extends GuidedPromptData<RnnParams> {
  /** What running the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    /** Regime of the first-input influence ‖∂h_T/∂h₁‖ (vanishing < 0.01, exploding > 100). */
    regime: Regime;
    /** The gradient was clipped (‖g‖ above the threshold) or not; omitted when clipping is off and irrelevant. */
    clipped?: boolean;
  };
}

export type RnnScenario = ScenarioData<RnnParams, RnnPrompt>;

/** A fixed 30-bit sequence: the scenarios use its first 8, 24 and 30 values; the length slider extends sequences with it. */
export const BASE_BITS: readonly number[] = [
  1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0,
];

/** Only the first input is 1, all the others are 0: the cleanest way to follow what x₁ leaves behind. */
export const pulseBits = (length: number): number[] => Array.from({ length }, (_, i) => (i === 0 ? 1 : 0));
export const alternatingBits = (length: number): number[] => Array.from({ length }, (_, i) => (i % 2 === 0 ? 1 : 0));
export const exampleBits = (length: number): number[] => BASE_BITS.slice(0, length);

/** Resizes a sequence: cuts it, or appends the next values of BASE_BITS. */
export function resizeBits(bits: readonly number[], length: number): number[] {
  return Array.from({ length }, (_, i) => (i < bits.length ? bits[i] : BASE_BITS[i]));
}

export const DEFAULT_THRESHOLD = 5;

export const scenarios: RnnScenario[] = [
  {
    id: 'easy',
    title: { it: 'Pochi passi', en: 'A few steps' },
    description: {
      it: 'Otto passi con ρ = 1: premi Passo e guarda la colonna del tempo che avanza. Lo stato nascosto hₜ cambia a ogni passo perché dipende sia dall’ingresso xₜ sia dallo stato precedente; le matrici sono sempre le stesse.',
      en: 'Eight steps with ρ = 1: press Step and watch the column of time move on. The hidden state hₜ changes at every step because it depends on both the input xₜ and the previous state; the matrices are always the same.',
    },
    params: { rho: 1, bits: exampleBits(8), clip: false, threshold: DEFAULT_THRESHOLD },
    prompts: [
      {
        text: {
          it: 'Premi «Impulso»: solo x₁ vale 1. L’eco di quel primo ingresso resta nello stato per tutti gli otto passi?',
          en: 'Press “Pulse”: only x₁ is 1. Does the echo of that first input stay in the state for all eight steps?',
        },
        apply: { bits: pulseBits(8) },
        explanation: {
          it: 'Sì. Con ρ = 1 il cambio di stato dovuto a x₁ passa quasi intatto fino a h₈: capovolgere solo il primo ingresso sposta lo stato finale di 0.457 e ‖∂h₈/∂h₁‖ vale 0.909. Dopo l’impulso gli ingressi sono 0, ma lo stato continua a muoversi: è la memoria della rete.',
          en: 'Yes. With ρ = 1 the change of state caused by x₁ travels almost intact to h₈: flipping only the first input moves the final state by 0.457, and ‖∂h₈/∂h₁‖ is 0.909. After the pulse the inputs are 0, yet the state keeps moving: that is the network’s memory.',
        },
        expect: { regime: 'stable' },
      },
      {
        text: {
          it: 'Con l’impulso, porta ρ a 0.5. Che cosa succede all’eco di x₁?',
          en: 'With the pulse, set ρ to 0.5. What happens to the echo of x₁?',
        },
        apply: { bits: pulseBits(8), rho: 0.5 },
        explanation: {
          it: 'L’eco si spegne: ogni passo moltiplica l’influenza per al più 0.5, quindi dopo sette passi ‖∂h₈/∂h₁‖ ≤ 0.5⁷ ≈ 0.0078 (il valore esatto è 0.0076). Capovolgere x₁ sposta lo stato finale di appena 0.0057: già a otto passi la rete ha quasi dimenticato come iniziava la sequenza.',
          en: 'The echo dies out: every step multiplies the influence by at most 0.5, so after seven steps ‖∂h₈/∂h₁‖ ≤ 0.5⁷ ≈ 0.0078 (the exact value is 0.0076). Flipping x₁ moves the final state by only 0.0057: after just eight steps the network has almost forgotten how the sequence began.',
        },
        expect: { regime: 'vanishing' },
      },
      {
        text: {
          it: 'Torna alla sequenza di esempio e porta ρ a 2. L’influenza del primo passo cala o cresce?',
          en: 'Go back to the example sequence and set ρ to 2. Does the influence of the first step shrink or grow?',
        },
        apply: { rho: 2 },
        explanation: {
          it: 'Cresce: ‖∂h₈/∂h₁‖ vale 11.4. Con ρ > 1 i fattori per passo possono superare 1, e il prodotto di sette fattori diventa grande. Ma tanh satura (celle quasi piene di colore) e rallenta la crescita: il limite teorico 2⁷ = 128 non viene raggiunto.',
          en: 'It grows: ‖∂h₈/∂h₁‖ is 11.4. With ρ > 1 the per-step factors can exceed 1, and the product of seven factors gets large. But tanh saturates (nearly full-colour cells) and slows the growth: the theoretical limit 2⁷ = 128 is not reached.',
        },
        expect: { regime: 'stable' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'La memoria svanisce', en: 'Memory fades' },
    description: {
      it: 'Ventiquattro passi con ρ = 0.7. Guarda il grafico in basso: il gradiente da h₂₄ a h₁ perde un fattore ≈ 0.66 a ogni passo e dopo 24 passi vale 7·10⁻⁵. Il primo ingresso non lascia quasi traccia nell’uscita finale.',
      en: 'Twenty-four steps with ρ = 0.7. Look at the chart below: the gradient from h₂₄ to h₁ loses a factor of about 0.66 at every step and after 24 steps it is 7·10⁻⁵. The first input leaves almost no trace in the final output.',
    },
    params: { rho: 0.7, bits: exampleBits(24), clip: false, threshold: DEFAULT_THRESHOLD },
    prompts: [
      {
        text: {
          it: 'Accorcia la sequenza a 8 passi. Quanto pesa ora il primo ingresso?',
          en: 'Shorten the sequence to 8 steps. How much does the first input weigh now?',
        },
        apply: { bits: exampleBits(8) },
        explanation: {
          it: 'Con 8 passi ‖∂h₈/∂h₁‖ vale 0.065: poco, ma ancora percepibile. A 24 passi è circa 1000 volte più piccolo (7·10⁻⁵). Più la sequenza è lunga, più la rete deve «ricordare» a lungo, e il gradiente che porta questa informazione è un prodotto di più fattori minori di 1.',
          en: 'With 8 steps ‖∂h₈/∂h₁‖ is 0.065: small, but still noticeable. At 24 steps it is about 1000 times smaller (7·10⁻⁵). The longer the sequence, the longer the network must “remember”, and the gradient carrying that information is a product of more factors below 1.',
        },
        expect: { regime: 'stable' },
      },
      {
        text: {
          it: 'Riporta la lunghezza a 24 e porta ρ a 1. La memoria è salva?',
          en: 'Put the length back to 24 and set ρ to 1. Is the memory saved?',
        },
        apply: { rho: 1 },
        explanation: {
          it: 'In gran parte sì: ‖∂h₂₄/∂h₁‖ sale a 0.149, circa duemila volte più di prima. Ma non è un rimedio: ρ = 1 è un equilibrio fragile, perché la derivata 1 − h² di tanh è sempre sotto 1 e continua a erodere il prodotto, mentre appena ρ cresce un po’ si rischia il caso opposto (esplosione).',
          en: 'Largely yes: ‖∂h₂₄/∂h₁‖ rises to 0.149, about two thousand times more than before. But it is not a cure: ρ = 1 is a fragile balance, because the derivative 1 − h² of tanh is always below 1 and keeps eroding the product, while a slightly larger ρ risks the opposite (explosion).',
        },
        expect: { regime: 'stable' },
      },
      {
        text: {
          it: 'Prova ρ = 0.4. Quanti ordini di grandezza si perdono in 24 passi?',
          en: 'Try ρ = 0.4. How many orders of magnitude are lost in 24 steps?',
        },
        apply: { rho: 0.4 },
        explanation: {
          it: 'Quasi dieci: ‖∂h₂₄/∂h₁‖ vale 2.3·10⁻¹⁰, e il limite ρ²³ = 0.4²³ ≈ 7·10⁻¹⁰ lo contiene. Con ρ piccolo la rete ha una memoria cortissima: lo stato dipende quasi solo dagli ultimi ingressi.',
          en: 'Almost ten: ‖∂h₂₄/∂h₁‖ is 2.3·10⁻¹⁰, and the bound ρ²³ = 0.4²³ ≈ 7·10⁻¹⁰ contains it. With a small ρ the network has a very short memory: the state depends almost only on the most recent inputs.',
        },
        expect: { regime: 'vanishing' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Il gradiente esplode', en: 'The gradient explodes' },
    description: {
      it: 'Trenta passi con ρ = 3. Ora i fattori per passo superano 1: ‖∂h₃₀/∂h₁‖ è dell’ordine di 5000 e il gradiente completo dei pesi (BPTT) ha norma 320. Un solo aggiornamento con quel gradiente sconvolgerebbe i pesi.',
      en: 'Thirty steps with ρ = 3. Now the per-step factors exceed 1: ‖∂h₃₀/∂h₁‖ is of the order of 5000 and the full gradient of the weights (BPTT) has norm 320. A single update with that gradient would wreck the weights.',
    },
    params: { rho: 3, bits: exampleBits(30), clip: false, threshold: DEFAULT_THRESHOLD },
    prompts: [
      {
        text: {
          it: 'Attiva il clipping del gradiente con soglia τ = 5. Che cosa cambia?',
          en: 'Turn on gradient clipping with threshold τ = 5. What changes?',
        },
        apply: { clip: true, threshold: 5 },
        explanation: {
          it: 'Il gradiente completo ha norma 320 > 5: viene moltiplicato per 5/320 ≈ 0.016 e porta norma esattamente 5, con la stessa direzione. L’aggiornamento resta controllato. Ma ‖∂h₃₀/∂h₁‖ è sempre 5·10³: il clipping limita il passo, non cura la causa.',
          en: 'The full gradient has norm 320 > 5: it is multiplied by 5/320 ≈ 0.016 and ends up with norm exactly 5, in the same direction. The update stays under control. But ‖∂h₃₀/∂h₁‖ is still 5·10³: clipping limits the step, it does not cure the cause.',
        },
        expect: { regime: 'exploding', clipped: true },
      },
      {
        text: {
          it: 'Riporta ρ a 1.2 (clipping spento). L’esplosione scompare?',
          en: 'Bring ρ back to 1.2 (clipping off). Does the explosion go away?',
        },
        apply: { rho: 1.2 },
        explanation: {
          it: 'Sì: ‖∂h₃₀/∂h₁‖ vale circa 2 e il gradiente completo ha norma 6.25. Vicino a ρ ≈ 1 il prodotto di 29 fattori resta moderato. Il prezzo è che ρ non si può scegliere liberamente: dopo l’addestramento i pesi si spostano e il regime può cambiare.',
          en: 'Yes: ‖∂h₃₀/∂h₁‖ is about 2 and the full gradient has norm 6.25. Near ρ ≈ 1 the product of 29 factors stays moderate. The price is that ρ cannot be chosen freely: during training the weights move and the regime can change.',
        },
        expect: { regime: 'stable' },
      },
      {
        text: {
          it: 'Con ρ = 3, accorcia la sequenza a 10 passi. Basta per evitare l’esplosione?',
          en: 'With ρ = 3, shorten the sequence to 10 steps. Is that enough to avoid the explosion?',
        },
        apply: { bits: exampleBits(10) },
        explanation: {
          it: 'No: già dopo 9 passi ‖∂h₁₀/∂h₁‖ vale 287, sopra la soglia 100. Accorciare il tempo su cui si propaga il gradiente aiuta (è l’idea della BPTT troncata), ma con ρ = 3 il gradiente cresce fin dai primi passi.',
          en: 'No: after just 9 steps ‖∂h₁₀/∂h₁‖ is 287, above the threshold 100. Shortening the time over which the gradient travels helps (it is the idea of truncated BPTT), but with ρ = 3 the gradient grows from the very first steps.',
        },
        expect: { regime: 'exploding' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): RnnScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}

/** Preview: the eight-step example with ρ = 1, fully drawn. */
export const previewParams: RnnParams = scenarios[0].params;
