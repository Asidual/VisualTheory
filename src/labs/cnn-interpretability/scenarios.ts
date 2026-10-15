import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { ASCENT_STEPS, makeParams, type CnnParams } from './scene';

export interface CnnPrompt extends GuidedPromptData<CnnParams> {
  /** Names the promise to check in scenarios.test.ts. */
  key: string;
}

export type CnnScenario = ScenarioData<CnnParams, CnnPrompt>;

export const scenarios: CnnScenario[] = [
  {
    id: 'easy',
    title: { it: 'Quali pixel contano', en: 'Which pixels matter' },
    description: {
      it: 'Un 3 pulito, che la rete riconosce con probabilità 100.0%. Quali pixel spingono il punteggio della classe 3? Parti dal gradiente, che è rumoroso, e confrontalo con l’occlusione, che copre a blocchi, e con gradiente × ingresso.',
      en: 'A clean 3, which the network recognizes with probability 100.0%. Which pixels push the score of class 3? Start from the gradient, which is noisy, and compare it with occlusion, which covers blocks, and with gradient × input.',
    },
    params: makeParams({ sample: 'd3', method: 'saliency' }),
    prompts: [
      {
        key: 'easy-occlusion',
        text: {
          it: 'Passa all’occlusione con una patch di lato 6: dove sta l’evidenza per il 3?',
          en: 'Switch to occlusion with a patch of side 6: where is the evidence for the 3?',
        },
        apply: { method: 'occlusion', patch: 6 },
        explanation: {
          it: 'Il quadrato tratteggiato cade sul tratto centrale della cifra: coprirlo fa scendere il punteggio z₃ da 14.0 a 5.4, un calo di 8.6, e la probabilità del 3 da 100.0% a 85.2%. Coprire un angolo di sfondo non cambia nulla: il calo è 0.',
          en: 'The dashed square sits on the middle stroke of the digit: covering it lowers the score z₃ from 14.0 to 5.4, a drop of 8.6, and the probability of the 3 from 100.0% to 85.2%. Covering a corner of the background changes nothing: the drop is 0.',
        },
      },
      {
        key: 'easy-gradxinput',
        text: {
          it: 'Passa a gradiente × ingresso: dove sono finiti i puntini sullo sfondo?',
          en: 'Switch to gradient × input: where did the specks on the background go?',
        },
        apply: { method: 'gradxinput' },
        explanation: {
          it: 'Sono spariti: dove l’ingresso è 0 anche il prodotto è 0, quindi la mappa vive solo sull’inchiostro (87 pixel rossi e 49 blu). La somma di tutti i valori è +12.6, contro z₃ = 14.0: nel complesso l’inchiostro spinge il 3. Il prodotto nasconde i puntini della saliency, non li spiega.',
          en: 'They are gone: where the input is 0 the product is 0 too, so the map lives only on the ink (87 red pixels and 49 blue ones). The sum of all the values is +12.6, against z₃ = 14.0: overall the ink pushes the 3. The product hides the specks of the saliency, it does not explain them.',
        },
      },
      {
        key: 'easy-class8',
        text: {
          it: 'Con gradiente × ingresso, spiega la classe 8 invece del 3.',
          en: 'With gradient × input, explain class 8 instead of 3.',
        },
        apply: { method: 'gradxinput', cls: 8 },
        explanation: {
          it: 'Per la classe 8 il bilancio è negativo: la somma vale −4.8 (z₈ = −5.7), con 77 pixel blu e 59 rossi. L’inchiostro del 3 spinge giù l’8. La mappa risponde a «perché non un 8?», non solo a «perché un 3?».',
          en: 'For class 8 the balance is negative: the sum is −4.8 (z₈ = −5.7), with 77 blue pixels and 59 red ones. The ink of the 3 pushes the 8 down. The map answers “why not an 8?”, not only “why a 3?”.',
        },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Due classi, una cifra', en: 'Two classes, one digit' },
    description: {
      it: 'Un 2 scritto in modo da somigliare a un 7: la rete dà il 50.8% al 2 e il 49.2% al 7. Con Grad-CAM, sposta il cursore della classe: la cifra è la stessa, le mappe no. Dove sta l’evidenza per ciascuna classe, e che cosa non vede il metodo?',
      en: 'A 2 written so that it looks like a 7: the network gives 50.8% to the 2 and 49.2% to the 7. With Grad-CAM, move the class slider: the digit is the same, the maps are not. Where is the evidence for each class, and what does the method miss?',
    },
    params: makeParams({ sample: 'a5', method: 'gradcam' }),
    prompts: [
      {
        key: 'medium-seven',
        text: {
          it: 'Spiega la classe 7 sulla stessa cifra: dove si sposta l’evidenza?',
          en: 'Explain class 7 on the same digit: where does the evidence move?',
        },
        apply: { cls: 7 },
        explanation: {
          it: 'Per il 2 l’evidenza (50 celle su 64 positive) è centrata alla riga 12.0, nella parte alta; per il 7 scende alla riga 21.6 e le celle positive sono 20. I punteggi sono quasi uguali (z₂ = 9.09, z₇ = 9.06): la rete è indecisa e Grad-CAM mostra due letture diverse della stessa immagine.',
          en: 'For the 2 the evidence (50 of 64 cells positive) is centered at row 12.0, in the upper part; for the 7 it moves down to row 21.6 and 20 cells are positive. The scores are almost equal (z₂ = 9.09, z₇ = 9.06): the network is undecided and Grad-CAM shows two different readings of the same image.',
        },
      },
      {
        key: 'medium-four',
        text: {
          it: 'Passa a un 4 ambiguo (4/9) e spiega la classe 4.',
          en: 'Switch to an ambiguous 4 (4/9) and explain class 4.',
        },
        apply: { sample: 'a1', cls: 4 },
        explanation: {
          it: 'Il 4 ha 30 celle positive e il baricentro della mappa cade alla colonna 21.1, a destra del tratto: sulla riga 14 l’inchiostro arriva solo alla colonna 16. Le celle della mappa guardano campi di 14 × 14 pixel, quindi una zona calda può sconfinare dal tratto e includere lo spazio vuoto accanto. Probabilità: 9 al 48.3%, 4 al 47.6%.',
          en: 'The 4 has 30 positive cells and the centroid of the map falls at column 21.1, to the right of the stroke: on row 14 the ink only reaches column 16. The cells of the map look at 14 × 14 pixel fields, so a hot zone can spill beyond the stroke and take in the empty space next to it. Probabilities: 9 at 48.3%, 4 at 47.6%.',
        },
      },
      {
        key: 'medium-nine',
        text: {
          it: 'Ora spiega la classe 9 sulla stessa cifra, e poi prova l’occlusione.',
          en: 'Now explain class 9 on the same digit, and then try occlusion.',
        },
        apply: { sample: 'a1', cls: 9 },
        explanation: {
          it: 'La mappa è vuota: 0 celle su 64 sono positive, eppure il 9 ha il 48.3%, più del 4. La somma Σ α·A è negativa in ogni cella (il massimo è −0.006) e la ReLU la azzera: guarda la griglia 8 × 8. Una mappa vuota non è «nessuna evidenza». Con l’occlusione (patch 6) lo stesso 9 ha un punto sensibile, con un calo di 4.8.',
          en: 'The map is empty: 0 of 64 cells are positive, yet the 9 has 48.3%, more than the 4. The sum Σ α·A is negative in every cell (the largest is −0.006) and the ReLU zeroes it: look at the 8 × 8 grid. An empty map is not “no evidence”. With occlusion (patch 6) the same 9 has a sensitive spot, with a drop of 4.8.',
        },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Le trappole', en: 'The pitfalls' },
    description: {
      it: 'Due trappole. (a) La salita del gradiente sul punteggio del 3 produce un’immagine che la rete classifica con grande sicurezza ma che non somiglia a una cifra. (b) Una spiegazione deve dipendere dalla rete: metti pesi casuali negli ultimi strati e confronta le mappe, come in Adebayo et al. 2018.',
      en: 'Two pitfalls. (a) Gradient ascent on the score of the 3 produces an image that the network classifies with great confidence but that does not look like a digit. (b) An explanation must depend on the network: put random weights in the last layers and compare the maps, as in Adebayo et al. 2018.',
    },
    params: makeParams({ sample: 'd3', method: 'ascent', cls: 3 }),
    prompts: [
      {
        key: 'hard-ascent',
        text: {
          it: 'Premi Provalo: la salita parte da un’immagine nera, sulla classe 3, ed è già arrivata al passo 60.',
          en: 'Press Try it: the ascent starts from a black image, on class 3, and has already reached step 60.',
        },
        apply: { method: 'ascent', cls: 3, start: 'blank', lambda: 0.1, jitter: 2, seed: 1, step: ASCENT_STEPS },
        explanation: {
          it: 'Dopo 60 passi la rete dà al 3 il 99.9% (z₃ = 8.5), ma l’immagine è un pulviscolo di puntini: 34.6 di inchiostro totale contro 97.8 del 3 vero, con somiglianza coseno 0.35. Ciò che alza di più il punteggio non è ciò che noi chiamiamo un 3: è il seme degli esempi avversari (lezione 9.1, in arrivo).',
          en: 'After 60 steps the network gives the 3 a probability of 99.9% (z₃ = 8.5), but the image is a dust of specks: 34.6 of total ink against 97.8 for the real 3, with cosine similarity 0.35. What raises the score most is not what we call a 3: it is the seed of adversarial examples (lesson 9.1, coming soon).',
        },
      },
      {
        key: 'hard-sanity-gxi',
        text: {
          it: 'Metti pesi casuali in tutti e tre gli strati (seme 1) e guarda gradiente × ingresso, confrontando i valori assoluti.',
          en: 'Put random weights in all three layers (seed 1) and look at gradient × input, comparing absolute values.',
        },
        apply: { method: 'gradxinput', cls: 3, randomize: 3, seed: 1, compare: 'abs' },
        explanation: {
          it: 'La rete casuale prevede un 6 (31.1%), eppure ρ = 0.99: la mappa |g·x| è quasi identica a prima, perché ha valori solo sull’inchiostro. Non spiega la rete, mostra l’ingresso. Anche l’occlusione resta a 0.93, mentre |∂z/∂x| scende a 0.50 e Grad-CAM a 0.43.',
          en: 'The random network predicts a 6 (31.1%), yet ρ = 0.99: the map |g·x| is almost identical to before, because it has values only on the ink. It does not explain the network, it shows the input. Occlusion also stays at 0.93, while |∂z/∂x| drops to 0.50 and Grad-CAM to 0.43.',
        },
      },
      {
        key: 'hard-sanity-signed',
        text: {
          it: 'Stessa prova, ma confronta i valori con il segno.',
          en: 'Same test, but compare the signed values.',
        },
        apply: { method: 'gradxinput', cls: 3, randomize: 3, seed: 1, compare: 'signed' },
        explanation: {
          it: 'Con il segno ρ = −0.05: la correlazione è praticamente nulla, i pixel rossi e blu stanno in posti diversi da prima. Il valore assoluto nascondeva il cambiamento: la mappa dipende dalla rete, ma solo se la guardi nel modo giusto. Come si confronta conta.',
          en: 'With signs ρ = −0.05: the correlation is practically zero, the red and blue pixels sit in different places than before. The absolute value was hiding the change: the map does depend on the network, but only if you look at it the right way. How you compare matters.',
        },
      },
      {
        key: 'hard-sanity-cam',
        text: {
          it: 'Prova Grad-CAM con casuali gli ultimi due strati (denso e convoluzione 2, seme 1).',
          en: 'Try Grad-CAM with the last two layers random (dense and convolution 2, seed 1).',
        },
        apply: { method: 'gradcam', cls: 3, randomize: 2, seed: 1, compare: 'abs' },
        explanation: {
          it: 'ρ = −0.05: la mappa non ha più alcuna relazione con quella della rete addestrata. È ciò che ci aspettiamo da un metodo che dipende dalla rete: passa il controllo (condizione necessaria, non sufficiente).',
          en: 'ρ = −0.05: the map has no relation left with that of the trained network. That is what we expect from a method that depends on the network: it passes the check (necessary, not sufficient).',
        },
      },
    ],
  },
];

export const getScenario = (id: ScenarioId): CnnScenario => scenarios.find((s) => s.id === id) ?? scenarios[0];

export const previewParams: CnnParams = makeParams({ sample: 'a5', method: 'gradcam' });
