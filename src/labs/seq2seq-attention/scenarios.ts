import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { BottleneckRegime, OrderKind, Params, ScoreKind } from './model';

export type S2sParams = Params;

export interface S2sPrompt extends GuidedPromptData<S2sParams> {
  /** What running the prompt must produce; checked by scenarios.test.ts. Only the fields that apply are set. */
  expect: {
    /** easy: index of the best source word at the chosen target word, and how it follows the previous one. */
    best?: number;
    order?: OrderKind;
    /** medium: score function used, index of the state with the largest weight, and that weight (inclusive range). */
    score?: ScoreKind;
    maxAlpha?: readonly [number, number];
    /** hard: regime of the single vector and the accuracy of the single vector and of attention (inclusive ranges). */
    regime?: BottleneckRegime;
    accSingle?: readonly [number, number];
    accAttention?: readonly [number, number];
  };
}

export type S2sScenario = ScenarioData<S2sParams, S2sPrompt>;

const base: S2sParams = {
  pair: 0,
  step: 4,
  beta: 1,
  score: 'dot',
  sx: -1,
  sy: 1.4,
  dimExp: 6,
  n: 8,
};

export const scenarios: S2sScenario[] = [
  {
    id: 'easy',
    title: { it: 'La matrice di allineamento', en: 'The alignment matrix' },
    description: {
      it: 'Una frase tradotta parola per parola. Per ogni parola target il decoder confronta il suo stato con gli stati dell’encoder, trasforma i punteggi in pesi e li usa per mediare gli stati. Gli stati sono numeri inventati a mano, non un traduttore addestrato: servono per vedere i calcoli. In italiano l’aggettivo segue il nome, in inglese lo precede: l’allineamento si incrocia. Premi «Ricomincia» e poi «Un passo» per riempire la matrice una riga alla volta.',
      en: 'A sentence translated word by word. For every target word the decoder compares its state with the encoder states, turns the scores into weights and uses them to average the states. The states are numbers invented by hand, not a trained translator: they are there so that you can see the computation. In Italian the adjective follows the noun, in English it comes before: the alignment crosses. Press “Restart” and then “One step” to fill the matrix one row at a time.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Scegli la prima coppia di frasi e vai al secondo passo: la parola target è «black». Dove guarda?',
          en: 'With the first sentence pair, go to the second step: the target word is “black”. Where does it look?',
        },
        apply: { pair: 0, step: 2, beta: 1 },
        explanation: {
          it: '«black» guarda «nero», la terza parola sorgente, con peso 0.60, e quasi ignora «gatto» (0.23), che pure è la parola vicina nella frase italiana. Salta avanti di due posizioni: è il primo segno dell’incrocio.',
          en: '“black” looks at “nero”, the third source word, with weight 0.60, and almost ignores “gatto” (0.23), the word next to it in the Italian sentence. It jumps ahead by two positions: the first sign of the crossing.',
        },
        expect: { best: 2, order: 'skip' },
      },
      {
        text: {
          it: 'Passa al terzo passo: la parola target è «cat». Il decoder torna indietro?',
          en: 'Go to the third step: the target word is “cat”. Does the decoder look back?',
        },
        apply: { pair: 0, step: 3, beta: 1 },
        explanation: {
          it: 'Sì: «cat» guarda «gatto», la seconda parola sorgente (peso 0.62), cioè una posizione prima di «nero». Le due righe «black» e «cat» si incrociano nella matrice: l’ordine degli aggettivi è invertito rispetto all’italiano e la cella più chiara non sta sulla diagonale.',
          en: 'Yes: “cat” looks at “gatto”, the second source word (weight 0.62), one position before “nero”. The “black” and “cat” rows cross in the matrix: the order of adjective and noun is swapped with respect to Italian and the brightest cell is not on the diagonal.',
        },
        expect: { best: 1, order: 'back' },
      },
      {
        text: {
          it: 'Scegli la seconda coppia («la macchina rossa di Maria» → «Maria’s red car») e vai al primo passo. Quante parole sorgente servono per «Maria’s»?',
          en: 'Choose the second pair (“la macchina rossa di Maria” → “Maria’s red car”) and go to the first step. How many source words does “Maria’s” need?',
        },
        apply: { pair: 1, step: 1, beta: 1 },
        explanation: {
          it: 'Due: «Maria» ha peso 0.41 e «di» 0.35, insieme 0.76. L’inglese ha un solo token dove l’italiano ne ha due, e l’attenzione mescola gli stati di entrambi. Con tre righe e cinque colonne la matrice non è quadrata, e «la» non riceve quasi nulla.',
          en: 'Two: “Maria” has weight 0.41 and “di” 0.35, together 0.76. English has one token where Italian has two, and attention mixes the states of both. With three rows and five columns the matrix is not square, and “la” gets almost nothing.',
        },
        expect: { best: 4, order: 'first' },
      },
      {
        text: {
          it: 'Torna alla prima coppia, secondo passo, e porta la nitidezza β al massimo (4). Che cosa succede ai pesi?',
          en: 'Back to the first pair, second step, and set the sharpness β to its maximum (4). What happens to the weights?',
        },
        apply: { pair: 0, step: 2, beta: 4 },
        explanation: {
          it: 'Il peso di «nero» sale da 0.60 a 0.98: l’attenzione diventa quasi una scelta dura. All’altro estremo (β = 0.25) il peso migliore scende a 0.33, poco sopra l’uniforme 0.25. β moltiplica i punteggi prima della softmax; non cambia quale parola vince.',
          en: 'The weight of “nero” rises from 0.60 to 0.98: attention becomes almost a hard choice. At the other extreme (β = 0.25) the best weight falls to 0.33, just above the uniform 0.25. β multiplies the scores before the softmax; it does not change which word wins.',
        },
        expect: { best: 2, order: 'skip', maxAlpha: [0.97, 0.99] },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Additivo o prodotto scalare', en: 'Additive or dot product' },
    description: {
      it: 'Quattro stati dell’encoder sono punti di un piano; tu muovi lo stato del decoder s con due cursori. Il punteggio a prodotto scalare (Luong) è eᵢ = s·hᵢ; quello additivo (Bahdanau) è vᵀ tanh(Wₛ s + Wₕ h + b), qui con pesi scelti a mano: premia gli stati vicini a s. Confronta come cambiano i pesi.',
      en: 'Four encoder states are points of a plane; you move the decoder state s with two sliders. The dot-product score (Luong) is eᵢ = s·hᵢ; the additive one (Bahdanau) is vᵀ tanh(Wₛ s + Wₕ h + b), here with hand-set weights: it rewards states that are close to s. Compare how the weights change.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Con il prodotto scalare, metti s esattamente sopra h₂, cioè (0.8, 1.0). Quale stato prende più peso?',
          en: 'With the dot product, put s exactly on top of h₂, that is (0.8, 1.0). Which state gets the most weight?',
        },
        apply: { score: 'dot', sx: 0.8, sy: 1, beta: 1 },
        explanation: {
          it: 'Vince h₁ (0.53), non h₂ (0.34), anche se s coincide con h₂. Il prodotto scalare premia la lunghezza oltre alla direzione: h₁ ha norma 2.06, h₂ solo 1.28, e s·h₁ = 2.1 supera s·h₂ = 1.64.',
          en: 'h₁ wins (0.53), not h₂ (0.34), even though s coincides with h₂. The dot product rewards length as well as direction: h₁ has norm 2.06, h₂ only 1.28, and s·h₁ = 2.1 beats s·h₂ = 1.64.',
        },
        expect: { score: 'dot', best: 0, maxAlpha: [0.52, 0.54] },
      },
      {
        text: {
          it: 'Passa al punteggio additivo, con s ancora su h₂. Che cosa cambia?',
          en: 'Switch to the additive score, with s still on h₂. What changes?',
        },
        apply: { score: 'additive', sx: 0.8, sy: 1, beta: 1 },
        explanation: {
          it: 'Ora vince h₂ con peso 0.80: con questi pesi scelti a mano il punteggio additivo è massimo quando h coincide con s e cala allontanandosi, quindi non premia la lunghezza. Una rete addestrata sceglierebbe i propri pesi: la forma additiva può esprimere un confronto «per vicinanza», il prodotto scalare no.',
          en: 'Now h₂ wins with weight 0.80: with these hand-set weights the additive score is largest when h coincides with s and falls off with distance, so it does not reward length. A trained network would choose its own weights: the additive form can express a “by closeness” comparison, the dot product cannot.',
        },
        expect: { score: 'additive', best: 1, maxAlpha: [0.79, 0.81] },
      },
      {
        text: {
          it: 'Torna al prodotto scalare e raddoppia lo stato: s = (1.6, 2.0), stessa direzione di prima. I pesi cambiano?',
          en: 'Go back to the dot product and double the state: s = (1.6, 2.0), the same direction as before. Do the weights change?',
        },
        apply: { score: 'dot', sx: 1.6, sy: 2, beta: 1 },
        explanation: {
          it: 'Sì, anche se la direzione è la stessa: il peso di h₁ sale da 0.53 a 0.69. Con il prodotto scalare i punteggi crescono con la lunghezza di s, quindi raddoppiare s equivale a raddoppiare β: attenzione più nitida.',
          en: 'Yes, even though the direction is the same: the weight of h₁ rises from 0.53 to 0.69. With the dot product the scores grow with the length of s, so doubling s is the same as doubling β: sharper attention.',
        },
        expect: { score: 'dot', best: 0, maxAlpha: [0.68, 0.7] },
      },
      {
        text: {
          it: 'Ora lo stesso s = (1.6, 2.0) con il punteggio additivo. Quanto pesa il migliore?',
          en: 'Now the same s = (1.6, 2.0) with the additive score. How much does the best state weigh?',
        },
        apply: { score: 'additive', sx: 1.6, sy: 2, beta: 1 },
        explanation: {
          it: 'Il migliore (h₂) scende a 0.50, contro 0.80 con s = (0.8, 1.0): ora s è lontano da tutti e quattro gli stati, i punteggi additivi sono tutti piccoli e vicini tra loro, e i pesi si appiattiscono. Il punteggio additivo non cresce all’infinito: è limitato da Σ|vᵤ| = 8.',
          en: 'The best one (h₂) falls to 0.50, against 0.80 with s = (0.8, 1.0): now s is far from all four states, the additive scores are all small and close to each other, and the weights flatten. The additive score does not grow without limit: it is bounded by Σ|vᵤ| = 8.',
        },
        expect: { score: 'additive', best: 1, maxAlpha: [0.49, 0.52] },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Il collo di bottiglia', en: 'The bottleneck' },
    description: {
      it: 'Memorizza n parole in un solo vettore di d numeri (la somma delle parole legate alla loro posizione) oppure tienile tutte e leggile con l’attenzione. Si chiede: «che parola c’era in posizione k?». Il grafico mostra la frazione di risposte giuste in funzione di n, calcolata su 24 sequenze con seme fisso. È un giocattolo con vettori casuali, non una rete addestrata, ma il fenomeno è lo stesso della figura sulla lunghezza delle frasi nell’articolo di Bahdanau et al.',
      en: 'Store n words in one vector of d numbers (the sum of the words bound to their positions) or keep all of them and read them with attention. The question is: “which word was at position k?”. The chart shows the fraction of correct answers as a function of n, computed on 24 sequences with a fixed seed. It is a toy with random vectors, not a trained network, but the phenomenon is the same as in the sentence-length figure of the Bahdanau et al. paper.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Con d = 64, porta n a 4. Il vettore unico regge?',
          en: 'With d = 64, set n to 4. Does the single vector hold up?',
        },
        apply: { dimExp: 6, n: 4 },
        explanation: {
          it: 'Sì: con 4 parole il vettore unico ne recupera il 99% e l’attenzione il 100%. Una frase corta entra tranquillamente in un vettore: il problema non si vede finché le frasi sono brevi.',
          en: 'Yes: with 4 words the single vector recovers 99% of them and attention 100%. A short sentence fits easily in one vector: the problem is invisible as long as sentences are short.',
        },
        expect: { regime: 'holds', accSingle: [0.98, 1], accAttention: [0.99, 1] },
      },
      {
        text: {
          it: 'Con d = 64, porta n a 32. Che cosa succede alle due curve?',
          en: 'With d = 64, set n to 32. What happens to the two curves?',
        },
        apply: { dimExp: 6, n: 32 },
        explanation: {
          it: 'Il vettore unico ne recupera solo il 37% (il caso è 6%), mentre l’attenzione resta al 100%. Ma l’attenzione non è gratis: tiene 32·64 = 2048 numeri invece di 64.',
          en: 'The single vector recovers only 37% (chance is 6%), while attention stays at 100%. But attention is not free: it keeps 32·64 = 2048 numbers instead of 64.',
        },
        expect: { regime: 'broken', accSingle: [0.36, 0.38], accAttention: [0.99, 1] },
      },
      {
        text: {
          it: 'Parti da d = 64 e n = 8, poi raddoppia entrambi: d = 128 e n = 16. L’accuratezza del vettore unico cambia?',
          en: 'Start from d = 64 and n = 8, then double both: d = 128 and n = 16. Does the accuracy of the single vector change?',
        },
        apply: { dimExp: 7, n: 16 },
        explanation: {
          it: 'Quasi per nulla: 0.85 con d = 64 e n = 8, 0.85 con d = 128 e n = 16. La capacità del vettore unico cresce proporzionalmente a d: un vettore più largo sposta il collo di bottiglia in avanti, ma non lo elimina, perché le frasi possono sempre essere più lunghe.',
          en: 'Hardly at all: 0.85 with d = 64 and n = 8, 0.85 with d = 128 and n = 16. The capacity of the single vector grows in proportion to d: a wider vector moves the bottleneck further out, but does not remove it, because sentences can always be longer.',
        },
        expect: { regime: 'degrading', accSingle: [0.84, 0.86], accAttention: [0.99, 1] },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): S2sScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}

/** Preview: the first sentence pair, the second target word selected. */
export const previewParams: S2sParams = { ...base, step: 2 };
