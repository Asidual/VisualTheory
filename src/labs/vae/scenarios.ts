import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ModelName } from './model';

/** Seed of the noise: eps of the reparameterization panel and the samples from the prior are functions of (SEED, draw). */
export const SEED = 8101;

/** Everything the learner can change; a guided prompt replaces some of it. */
export interface VaeParams {
  /** Which of the three trained models is used. */
  model: ModelName;
  /** The cursor of the latent plane (z₁, z₂). */
  z: [number, number];
  /** Plane with the encoded digits, or the 9 × 9 lattice of decodings. */
  view: 'map' | 'grid';
  /** Highlight one class on the plane (null: all). */
  focus: number | null;
  /** Interpolation: start and end digits (index 0-99 in the list of examples, class by class) and the position t in [0, 1]. */
  a: number;
  b: number;
  t: number;
  /** Reparameterization panel: the digit (0-99) and which draw of the noise (draw k always gives the same eps). */
  digit: number;
  draw: number;
  /** Samples from the prior N(0, I): which draw of 16. */
  priorDraw: number;
}

export type VaePrompt = GuidedPromptData<VaeParams>;
export type VaeScenario = ScenarioData<VaeParams, VaePrompt>;

const base: VaeParams = {
  model: 'standard',
  z: [-0.8, -1.97],
  view: 'map',
  focus: null,
  a: 10,
  b: 70,
  t: 0.5,
  digit: 70,
  draw: 0,
  priorDraw: 0,
};

/** Index of the first example of class c in the lists of digits (ten per class). */
export const firstOf = (c: number, perClass = 10): number => c * perClass;

export const scenarios: VaeScenario[] = [
  {
    id: 'easy',
    title: { it: 'Cammina nello spazio latente', en: 'Walk the latent space' },
    description: {
      it: 'Ogni punto è una cifra di test codificata dall’encoder in due numeri (z₁, z₂), colorata per classe. Trascina il cursore sulla mappa (o usa gli slider o le frecce) e guarda che cifra disegna il decoder in quel punto: punti vicini, cifre simili.',
      en: 'Each dot is a test digit that the encoder turned into two numbers (z₁, z₂), colored by class. Drag the cursor over the map (or use the sliders or the arrow keys) and see what digit the decoder draws there: nearby points, similar digits.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Porta il cursore su un punto della classe 1, vicino al centro del loro gruppo.',
          en: 'Put the cursor on a dot of class 1, near the center of their group.',
        },
        apply: { z: [1.8, -2.73] },
        explanation: {
          it: 'Il cursore va in z = (1.80, −2.73), sopra un punto della classe 1: il centro esatto del gruppo, (1.97, −2.55), cade in un piccolo vuoto dell’arco. Il decoder disegna un 1 e i 5 punti più vicini sono tutti 1: in questa regione l’encoder ha messo solo cifre 1.',
          en: 'The cursor goes to z = (1.80, −2.73), on top of a dot of class 1: the exact center of the group, (1.97, −2.55), falls in a small gap in the arc. The decoder draws a 1 and the 5 nearest dots are all 1s: in this region the encoder put only 1s.',
        },
      },
      {
        text: {
          it: 'Mettiti a metà strada tra il centro dei 7 e quello dei 9.',
          en: 'Stand halfway between the center of the 7s and the center of the 9s.',
        },
        apply: { z: [-0.91, -1.67] },
        explanation: {
          it: 'Il cursore va in z = (−0.91, −1.67). Qui i punti vicini sono un misto di 4, 7 e 9, e l’immagine è una forma intermedia fra queste cifre: nello spazio latente vicino vuol dire simile.',
          en: 'The cursor goes to z = (−0.91, −1.67). The dots around are a mix of 4s, 7s and 9s, and the image is a shape in between these digits: in the latent space, close means similar.',
        },
      },
      {
        text: {
          it: 'Passa alla griglia 9 × 9 e guarda come cambiano le celle vicine.',
          en: 'Switch to the 9 × 9 grid and look at how neighboring cells change.',
        },
        apply: { view: 'grid' },
        explanation: {
          it: 'Ogni cella è la decodifica del suo centro. Due celle adiacenti differiscono in media di 0.046 per pixel, due celle a quattro passi di distanza di 0.149: il decoder è una funzione continua, e le cifre cambiano gradualmente da una regione all’altra.',
          en: 'Each cell is the decoding of its center. Two adjacent cells differ by 0.046 per pixel on average, two cells four steps apart by 0.149: the decoder is a continuous function, and the digits change gradually from one region to the next.',
        },
      },
      {
        text: {
          it: 'Guarda il pannello «Codifica una cifra» più in basso: è il primo 7 del test, con la prima estrazione di ε.',
          en: 'Look at the “Encode a digit” panel further down: it is the first 7 of the test set, with the first draw of ε.',
        },
        apply: { digit: 70, draw: 0 },
        explanation: {
          it: 'L’encoder dà μ = (−0.357, −2.196) e σ = (0.057, 0.156). Con ε = (1.73, 1.45) si ottiene z = μ + σ ⊙ ε = (−0.258, −1.970). Il termine di ricostruzione vale 111.2 nat (106.8 se z = μ) e il KL 6.21 nat.',
          en: 'The encoder gives μ = (−0.357, −2.196) and σ = (0.057, 0.156). With ε = (1.73, 1.45) we get z = μ + σ ⊙ ε = (−0.258, −1.970). The reconstruction term is 111.2 nats (106.8 if z = μ) and the KL is 6.21 nats.',
        },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Interpola tra due cifre', en: 'Interpolate between two digits' },
    description: {
      it: 'Scegli due cifre di test, A e B. La striscia in alto decodifica i punti della retta che li unisce nello spazio latente; quella in basso mescola i pixel (dissolvenza incrociata). Sposta t e confronta: la dissolvenza mostra due cifre sbiadite, il decoder disegna una sola forma che si trasforma.',
      en: 'Pick two test digits, A and B. The top strip decodes the points of the straight line that joins them in latent space; the bottom one blends the pixels (a cross-fade). Move t and compare: the cross-fade shows two faded digits, the decoder draws one shape that transforms.',
    },
    params: { ...base, a: 10, b: 70, t: 0.5 },
    prompts: [
      {
        text: { it: 'Interpola da un 1 a un 7 e guarda a metà strada (t = 0.5).', en: 'Interpolate from a 1 to a 7 and look halfway (t = 0.5).' },
        apply: { a: 10, b: 70, t: 0.5 },
        explanation: {
          it: 'A metà strada l’immagine decodificata ha 54 pixel sopra metà intensità: è un solo tratto che si piega da 1 a 7. La dissolvenza in pixel ne ha 20: sono un 1 e un 7 sbiaditi, sovrapposti.',
          en: 'Halfway, the decoded image has 54 pixels above half intensity: a single stroke that bends from a 1 into a 7. The pixel cross-fade has 20: a faded 1 and a faded 7 on top of each other.',
        },
      },
      {
        text: { it: 'Da un 7 a un 9, sempre a metà strada.', en: 'From a 7 to a 9, again halfway.' },
        apply: { a: 70, b: 90, t: 0.5 },
        explanation: {
          it: 'Pixel sopra metà intensità: 72 per il percorso latente, 32 per la dissolvenza. Lungo la striscia il tratto del 7 si chiude piano piano in un anello.',
          en: 'Pixels above half intensity: 72 for the latent path, 32 for the cross-fade. Along the strip the stroke of the 7 gradually closes into a loop.',
        },
      },
      {
        text: { it: 'Da uno 0 a un 1: guarda tutta la striscia, non solo il mezzo.', en: 'From a 0 to a 1: look at the whole strip, not just the middle.' },
        apply: { a: 0, b: 10, t: 0.5 },
        explanation: {
          it: 'La retta nello spazio latente attraversa le regioni di altre cifre: le immagini intermedie somigliano a un 3 e a un 8 prima di arrivare all’1. Ogni immagine è una cifra plausibile, ma non per forza una delle due che hai scelto.',
          en: 'The straight line in latent space crosses the regions of other digits: the intermediate images look like a 3 and an 8 before reaching the 1. Every image is a plausible digit, but not necessarily one of the two you picked.',
        },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Il compromesso di β', en: 'The β trade-off' },
    description: {
      it: 'Tre modelli identici addestrati con β diverso: β piccolo è quasi un autoencoder semplice, β = 1 è il VAE standard, β grande spinge forte verso il prior. Passa da uno all’altro e confronta la mappa, la griglia e i 16 campioni estratti dal prior N(0, I) (stessa estrazione per tutti).',
      en: 'Three identical models trained with a different β: a small β is almost a plain autoencoder, β = 1 is the standard VAE, a large β pulls hard toward the prior. Switch between them and compare the map, the grid and the 16 samples drawn from the prior N(0, I) (the same draw for all).',
    },
    params: { ...base, model: 'low' },
    prompts: [
      {
        text: { it: 'Scegli β = 0.005 e guarda la griglia.', en: 'Pick β = 0.005 and look at the grid.' },
        apply: { model: 'low', view: 'grid' },
        explanation: {
          it: 'La ricostruzione è buona quanto con β = 1 (153.5 contro 154.5 nat), ma il KL è 27.0 nat contro 5.7 e solo il 29% dei punti sta dentro il cerchio tratteggiato del prior (il 68% con β = 1). L’encoder ha stirato lo spazio e lasciato vaste zone vuote: nella griglia, dove non ci sono punti, le immagini sono frammenti spezzati e non cifre.',
          en: 'The reconstruction is as good as with β = 1 (153.5 versus 154.5 nats), but the KL is 27.0 nats against 5.7, and only 29% of the dots lie inside the dashed circle of the prior (68% with β = 1). The encoder stretched the space and left wide empty regions: in the grid, where there are no dots, the images are broken fragments, not digits.',
        },
      },
      {
        text: { it: 'Passa a β = 12 e guarda i campioni dal prior.', en: 'Switch to β = 12 and look at the samples from the prior.' },
        apply: { model: 'high', view: 'map', priorDraw: 0 },
        explanation: {
          it: 'Il KL scende a 1.65 nat e l’errore di ricostruzione sale a 174.0 (154.5 con β = 1): il decoder usa poco z e disegna forme sfocate (il pixel più luminoso arriva in media a 0.75, contro 0.84 con β = 1). I punti si sovrappongono: il voto dei 5 vicini più prossimi indovina la classe nel 39% dei casi, contro il 56%.',
          en: 'The KL drops to 1.65 nats and the reconstruction error rises to 174.0 (154.5 with β = 1): the decoder relies little on z and draws blurry shapes (the brightest pixel reaches 0.75 on average, against 0.84 with β = 1). The dots overlap: the vote of the 5 nearest dots guesses the class 39% of the time, against 56%.',
        },
      },
      {
        text: { it: 'Con β = 0.005 guarda σ e il KL del 7 nel pannello.', en: 'With β = 0.005 look at σ and at the KL of the 7 in the panel.' },
        apply: { model: 'low', digit: 70, draw: 0 },
        explanation: {
          it: 'Qui σ = (0.018, 0.014): il rumore sposta z di circa 0.03, quasi niente, e il KL di questa cifra vale 36.5 nat (6.2 con β = 1). Con β piccolo l’encoder è quasi deterministico, come in un autoencoder.',
          en: 'Here σ = (0.018, 0.014): the noise moves z by about 0.03, almost nothing, and the KL of this digit is 36.5 nats (6.2 with β = 1). With a small β the encoder is almost deterministic, as in a plain autoencoder.',
        },
      },
      {
        text: { it: 'Con β = 12 guarda quanto pesa il rumore sulla ricostruzione.', en: 'With β = 12 look at how much the noise weighs on the reconstruction.' },
        apply: { model: 'high', digit: 70, draw: 0 },
        explanation: {
          it: 'Con β = 12 è σ = (0.51, 0.58): con ε = (1.73, 1.45) il punto z si sposta di quasi una unità e il termine di ricostruzione sale a 168.2 nat, contro 119.2 con z = μ. Il KL è appena 2.27 nat.',
          en: 'With β = 12, σ = (0.51, 0.58): with ε = (1.73, 1.45) the point z moves by almost one unit and the reconstruction term rises to 168.2 nats, against 119.2 with z = μ. The KL is only 2.27 nats.',
        },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): VaeScenario {
  return scenarios.find((s) => s.id === id) ?? scenarios[0];
}
