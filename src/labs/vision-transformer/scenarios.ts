import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { DEFAULT_PARAMS, type VitParams } from './view';

/** What a prompt promises; checked by scenarios.test.ts against the real weights and the exported statistics. */
export type Claim =
  /** The readout of the first view: n tokens, n² attention entries, P² values per patch. */
  | { kind: 'tokens'; tokens: number; entries: number; patchLength: number }
  /** The [CLS] token is the selected token and it has no pixels. */
  | { kind: 'cls' }
  /** Share of the [CLS] attention on the four central patches in the chosen head of the chosen sample. */
  | { kind: 'centre'; min?: number; max?: number }
  /** The same bound for every one of the 16 samples. */
  | { kind: 'centreAll'; min?: number; max?: number }
  /** The two most probable digits are exactly `digits`, each with at least `minEach`, at most `maxGap` apart; the centre share is at least `centreMin`. */
  | { kind: 'doubt'; digits: readonly [number, number]; minEach: number; maxGap: number; centreMin: number }
  /** Shuffling with the chosen order changes the answer of the model from `from` to `to`. */
  | { kind: 'shuffleChanges'; from: number; to: number }
  /** With the chosen order, exactly `kept` of the 16 samples keep their answer. */
  | { kind: 'shuffleKept'; kept: number; total: number }
  /** The highlighted patch resembles its neighbors more than the far patches. */
  | { kind: 'nearFar'; nearMin: number; farMax: number };

export interface VitPrompt extends GuidedPromptData<VitParams> {
  expect: Claim;
}

export type VitScenario = ScenarioData<VitParams, VitPrompt>;

const base: VitParams = { ...DEFAULT_PARAMS };

export const scenarios: VitScenario[] = [
  {
    id: 'easy',
    title: { it: 'Dall’immagine ai token', en: 'From image to tokens' },
    description: {
      it: 'Una cifra 28 × 28 viene tagliata in patch di lato P e ogni patch diventa una riga della matrice dei token, più una riga per [CLS]. Cambia P: il numero di token n e il costo n² dell’attenzione cambiano molto più in fretta di quanto cambi la patch.',
      en: 'A 28 × 28 digit is cut into patches of side P and each patch becomes a row of the token matrix, plus one row for [CLS]. Change P: the number of tokens n and the n² cost of attention change much faster than the patch does.',
    },
    params: { ...base, sample: 'd7', patch: 7, token: 6 },
    prompts: [
      {
        text: { it: 'Porta il lato della patch a 4.', en: 'Set the patch side to 4.' },
        apply: { patch: 4, token: 0 },
        explanation: {
          it: 'Le patch diventano 49, quindi i token 50 con [CLS] (2.9 volte i 17 di prima), e i pesi di attenzione per testa 50² = 2 500: 8.65 volte più di 289 (17²). Ogni patch è un vettore di 16 pixel.',
          en: 'The patches become 49, so 50 tokens with [CLS] (2.9 times the previous 17), and the attention weights per head are 50² = 2,500: 8.65 times 289 (17²). Each patch is a vector of 16 pixels.',
        },
        expect: { kind: 'tokens', tokens: 50, entries: 2500, patchLength: 16 },
      },
      {
        text: { it: 'Porta il lato della patch a 14.', en: 'Set the patch side to 14.' },
        apply: { patch: 14, token: 1 },
        explanation: {
          it: 'Restano 4 patch da 196 pixel e 5 token: la matrice di attenzione ha solo 25 voci. Costa pochissimo, ma ogni patch contiene un quarto della cifra e il Transformer vede una griglia 2 × 2.',
          en: 'Only 4 patches of 196 pixels are left, and 5 tokens: the attention matrix has just 25 entries. It costs very little, but each patch holds a quarter of the digit and the Transformer sees a 2 × 2 grid.',
        },
        expect: { kind: 'tokens', tokens: 5, entries: 25, patchLength: 196 },
      },
      {
        text: { it: 'Con P = 7 scegli il token 0.', en: 'With P = 7 choose token 0.' },
        apply: { patch: 7, token: 0 },
        explanation: {
          it: 'Il token 0 è [CLS]: la riga in alto della matrice non è fatta di pixel, è un vettore appreso. Le altre 16 righe sono le patch, 49 pixel ciascuna: in tutto 17 token e 17² = 289 pesi di attenzione per testa.',
          en: 'Token 0 is [CLS]: the top row of the matrix is not made of pixels, it is a learned vector. The other 16 rows are the patches, 49 pixels each: 17 tokens in all and 17² = 289 attention weights per head.',
        },
        expect: { kind: 'cls' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Dove guarda [CLS]', en: 'Where [CLS] looks' },
    description: {
      it: 'Il modello addestrato risponde guardando il token [CLS] dopo due strati con due teste. Qui vedi, per ogni strato e testa, quanto [CLS] guarda ciascuna delle 16 patch di una cifra di test, e la matrice completa 17 × 17.',
      en: 'The trained model answers by reading the [CLS] token after two layers with two heads. Here you see, for every layer and head, how much [CLS] looks at each of the 16 patches of a test digit, and the full 17 × 17 matrix.',
    },
    params: { ...base, sample: 'd9', layer: 1, head: 0 },
    prompts: [
      {
        text: { it: 'Carica il 9 pulito e guarda lo strato 2, testa 1.', en: 'Load the clean 9 and look at layer 2, head 1.' },
        apply: { sample: 'd9', layer: 1, head: 0 },
        explanation: {
          it: 'Circa l’87% del peso di [CLS] va alle quattro patch centrali (6, 7, 10, 11): con un’attenzione uniforme sarebbe il 25%. Tra le 16 cifre del laboratorio questa testa ne dà sempre almeno il 40% al centro, perché è lì che sta l’inchiostro.',
          en: 'About 87% of the [CLS] weight goes to the four central patches (6, 7, 10, 11): with uniform attention it would be 25%. Across the 16 digits of the lab this head always gives at least 40% to the center, because that is where the ink is.',
        },
        expect: { kind: 'centre', min: 0.8, max: 0.95 },
      },
      {
        text: { it: 'Resta sul 9 e passa allo strato 1, testa 2.', en: 'Stay on the 9 and switch to layer 1, head 2.' },
        apply: { sample: 'd9', layer: 0, head: 1 },
        explanation: {
          it: 'Qui [CLS] dà solo il 14% circa alle patch centrali, meno del 25% di un’attenzione uniforme: guarda più ai bordi che al centro. Su nessuna delle 16 cifre del laboratorio supera il 27%. Teste diverse fanno lavori diversi.',
          en: 'Here [CLS] gives only about 14% to the central patches, less than the 25% of uniform attention: it looks more at the borders than at the center. On none of the 16 digits of the lab does it exceed 27%. Different heads do different jobs.',
        },
        expect: { kind: 'centre', max: 0.2 },
      },
      {
        text: { it: 'Carica il 4 ambiguo (con il punto interrogativo) e guarda lo strato 2, testa 1.', en: 'Load the ambiguous 4 (with the question mark) and look at layer 2, head 1.' },
        apply: { sample: 'a1', layer: 1, head: 0 },
        explanation: {
          it: 'Le barre dicono 4 al 50.8% e 9 al 48.5%: il modello è davvero in dubbio. Eppure la mappa di [CLS] somiglia a quella delle cifre sicure (circa il 67% sulle quattro patch centrali): l’attenzione mostra dove il modello guarda, non quanto è sicuro.',
          en: 'The bars say 4 at 50.8% and 9 at 48.5%: the model is truly in doubt. Yet the [CLS] map looks like those of the confident digits (about 67% on the four central patches): attention shows where the model looks, not how sure it is.',
        },
        expect: { kind: 'doubt', digits: [4, 9], minEach: 0.45, maxGap: 0.03, centreMin: 0.6 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'La posizione conta', en: 'Position matters' },
    description: {
      it: 'Il Vision Transformer non sa dove sta una patch se non glielo dice il suo vettore di posizione, appreso da zero. Guarda quanto i vettori di patch vicine si somigliano, poi rimescola le patch lasciando le posizioni dove sono, e confronta il modello con la CNN della lezione 4.4.',
      en: 'The Vision Transformer does not know where a patch is unless its position vector, learned from scratch, tells it. See how much the vectors of neighboring patches resemble each other, then shuffle the patches leaving the positions where they are, and compare the model with the CNN of lesson 4.4.',
    },
    params: { ...base, sample: 'd7', position: 8, shuffle: false, shuffleRun: 0 },
    prompts: [
      {
        text: { it: 'Seleziona il 7 pulito e accendi il rimescolamento (ordine 1).', en: 'Pick the clean 7 and switch the shuffle on (order 1).' },
        apply: { sample: 'd7', shuffle: true, shuffleRun: 0 },
        explanation: {
          it: 'Le 16 patch sono le stesse di prima, cambiano solo le posizioni a cui sono attaccate: il modello passa da 7 a 5. Non è una questione di pixel mancanti, ma di sapere dove stanno. Sull’intero test, con quattro ordini casuali, l’accuratezza scende dal 97,7% al 25% circa.',
          en: 'The 16 patches are the same as before, only the positions they are attached to change: the model goes from 7 to 5. It is not about missing pixels but about knowing where they are. On the whole test set, with four random orders, accuracy drops from 97.7% to about 25%.',
        },
        expect: { kind: 'shuffleChanges', from: 7, to: 5 },
      },
      {
        text: { it: 'Con l’ordine 1 accendi il rimescolamento e prova le 16 cifre: quante restano giuste?', en: 'With order 1 switch the shuffle on and try the 16 digits: how many stay right?' },
        apply: { sample: 'd1', shuffle: true, shuffleRun: 0 },
        explanation: {
          it: 'Con questo ordine soltanto 4 cifre su 16 (0, 1, 2 e il 7 ambiguo letto come 1) mantengono la risposta; le altre 12 cambiano. Il 1 resta un 1 con tutti e quattro gli ordini; per le altre cifre dipende dall’ordine (con l’ordine 2 si salva il 5 al posto dello 0).',
          en: 'With this order only 4 digits out of 16 (0, 1, 2 and the ambiguous 7 read as a 1) keep their answer; the other 12 change. The 1 stays a 1 with all four orders; for the other digits it depends on the order (with order 2 the 5 survives instead of the 0).',
        },
        expect: { kind: 'shuffleKept', kept: 4, total: 16 },
      },
      {
        text: { it: 'Evidenzia la patch 9 e guarda i valori «vicine» e «lontane».', en: 'Highlight patch 9 and read the “near” and “far” values.' },
        apply: { position: 8 },
        explanation: {
          it: 'Le patch accanto alla 9 hanno vettori di posizione con somiglianza media circa 0.24, quelle lontane circa −0.10. In media su tutte le coppie è +0.14 contro −0.08: una struttura 2D che il modello ha scoperto da solo. Senza traslazioni in addestramento non compare.',
          en: 'The patches next to patch 9 have position vectors with a mean similarity of about 0.24, the far ones about −0.10. Averaged over all pairs it is +0.14 against −0.08: a 2D structure the model discovered by itself. It does not appear without translations in training.',
        },
        expect: { kind: 'nearFar', nearMin: 0.15, farMax: 0 },
      },
    ],
  },
];

export const getScenario = (id: ScenarioId): VitScenario => scenarios.find((s) => s.id === id) ?? scenarios[0];
