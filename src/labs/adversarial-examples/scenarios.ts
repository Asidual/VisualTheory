import type { GuidedPromptData, ScenarioData } from '../types';
import { makeParams, type AdvParams } from './params';

export interface AdvPrompt extends GuidedPromptData<AdvParams> {
  /** Names the promise to check in scenarios.test.ts. */
  key: string;
}

export type AdvScenario = ScenarioData<AdvParams, AdvPrompt>;

/** The preview: FGSM on the clean 9, only ε can be moved. */
export const previewParams: AdvParams = makeParams({ sample: 'd9', eps: 0.05 });

export const scenarios: AdvScenario[] = [
  {
    id: 'easy',
    title: { it: 'Un passo lungo il gradiente', en: 'One step along the gradient' },
    description: {
      it: 'Un 9 pulito, che la rete riconosce con il 99.6%. FGSM sposta ogni pixel di ±ε nella direzione che fa salire la loss: l’immagine sembra uguale, la risposta può cambiare. Confronta con il rumore casuale della stessa dimensione.',
      en: 'A clean 9, which the network recognizes with 99.6%. FGSM moves every pixel by ±ε in the direction that raises the loss: the image looks the same, the answer can change. Compare with random noise of the same size.',
    },
    params: makeParams({ sample: 'd9', eps: 0.1, noise: false }),
    prompts: [
      {
        key: 'easy-fgsm',
        text: {
          it: 'Cifra 9, ε = 0.10, segno del gradiente: che cosa risponde la rete?',
          en: 'Digit 9, ε = 0.10, sign of the gradient: what does the network answer?',
        },
        apply: { sample: 'd9', eps: 0.1, noise: false },
        explanation: {
          it: 'La rete passa da «9» con 99.6% a «8» con circa 92%. La perturbazione ha norma L∞ pari a 0.10 e norma L2 circa 2.1 (non 2.8: i pixel già a 0 non possono scendere, e sono tagliati). Il gradiente ha scelto, pixel per pixel, la direzione che fa salire di più la loss.',
          en: 'The network goes from “9” with 99.6% to “8” with about 92%. The perturbation has L∞ norm 0.10 and L2 norm about 2.1 (not 2.8: pixels already at 0 cannot go lower, and are clipped). The gradient chose, pixel by pixel, the direction that raises the loss the most.',
        },
      },
      {
        key: 'easy-noise',
        text: {
          it: 'Stesso 9 e stesso ε = 0.10, ma con segni casuali: attiva «Rumore casuale».',
          en: 'Same 9 and same ε = 0.10, but with random signs: switch on “Random noise”.',
        },
        apply: { sample: 'd9', eps: 0.1, noise: true },
        explanation: {
          it: 'Il 9 resta un 9, con circa 99% (prima 99.6%): la stessa quantità di rumore, a segni casuali, non sposta quasi nulla. Sulle 16 cifre del laboratorio con ε = 0.10 il rumore cambia la risposta di una sola, l’ambigua 4/9 (da 9 a 4, che è la classe giusta); con ε = 0.30 ne cambia 4 su 16: l’1 pulito e tre ambigue. La direzione conta più della dimensione.',
          en: 'The 9 stays a 9, with about 99% (before 99.6%): the same amount of noise, with random signs, hardly moves anything. On the 16 digits of the lab with ε = 0.10 the noise changes the answer of just one, the ambiguous 4/9 (from 9 to 4, which is the right class); with ε = 0.30 it changes 4 out of 16: the clean 1 and three ambiguous ones. The direction matters more than the size.',
        },
      },
      {
        key: 'easy-ambiguous',
        text: {
          it: 'Scegli l’ambigua 7/1 (un 7 che somiglia a un 1) e porta ε a 0.01.',
          en: 'Pick the ambiguous 7/1 (a 7 that looks like a 1) and set ε to 0.01.',
        },
        apply: { sample: 'a2', eps: 0.01, noise: false },
        explanation: {
          it: 'Una cifra che la rete riconosce con il 58% è già vicina al confine fra due classi: bastano ε = 0.01 (un centesimo della scala) per attraversarlo, e la rete dice 1 con circa 64%. Le cifre pulite, riconosciute con il 99% o più, ne chiedono molto di più: con FGSM nessuna cambia risposta a ε = 0.05 e tutte e dieci la cambiano a ε = 0.20.',
          en: 'A digit the network recognizes with 58% already sits near the boundary between two classes: ε = 0.01 (one hundredth of the scale) is enough to cross it, and the network says 1 with about 64%. The clean digits, recognized with 99% or more, take much more: with FGSM none changes its answer at ε = 0.05 and all ten change it at ε = 0.20.',
        },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Più passi: PGD', en: 'More steps: PGD' },
    description: {
      it: 'Un 3 pulito. PGD ripete il passo di FGSM K volte, con passo più piccolo α, e dopo ogni passo proietta sul quadrato ±ε attorno all’originale. Prova anche l’attacco mirato, e confronta le tre curve di accuratezza sulle 16 cifre.',
      en: 'A clean 3. PGD repeats the FGSM step K times, with a smaller step α, and after each step projects onto the ±ε square around the original. Also try the targeted attack, and compare the three accuracy curves on the 16 digits.',
    },
    params: makeParams({ sample: 'd3', eps: 0.15, alpha: 0.04, steps: 10, targeted: false, target: 8 }),
    prompts: [
      {
        key: 'medium-fgsm',
        text: {
          it: 'Imposta K = 1 e α = 0.15 (cioè α = ε): con un solo passo, PGD è FGSM. Il 3 resiste?',
          en: 'Set K = 1 and α = 0.15 (that is, α = ε): with a single step, PGD is FGSM. Does the 3 hold?',
        },
        apply: { sample: 'd3', eps: 0.15, alpha: 0.15, steps: 1, targeted: false },
        explanation: {
          it: 'Sì: con un solo passo la rete dice ancora 3, con circa 91% (prima 100.0%). La loss è salita ma non abbastanza per cambiare la classe. FGSM è un attacco debole: una sola linearizzazione.',
          en: 'Yes: after a single step the network still says 3, with about 91% (before 100.0%). The loss rose but not enough to change the class. FGSM is a weak attack: a single linearization.',
        },
      },
      {
        key: 'medium-pgd',
        text: {
          it: 'Ora K = 10 e α = 0.04, sempre con ε = 0.15: dieci passi più piccoli.',
          en: 'Now K = 10 and α = 0.04, still with ε = 0.15: ten smaller steps.',
        },
        apply: { sample: 'd3', eps: 0.15, alpha: 0.04, steps: 10, targeted: false },
        explanation: {
          it: 'Dal passo 5 la rete dice 5, e a fine corsa lo dice con circa 79%. La norma L∞ arriva a 0.15 al passo 4 e lì resta (è la proiezione: ε è un tetto), mentre la loss continua a salire, da circa 0.5 a circa 1.6. Stesso ε di FGSM, attacco più forte.',
          en: 'From step 5 the network says 5, and at the end it says so with about 79%. The L∞ norm reaches 0.15 at step 4 and stays there (that is the projection: ε is a ceiling), while the loss keeps rising, from about 0.5 to about 1.6. Same ε as FGSM, stronger attack.',
        },
      },
      {
        key: 'medium-targeted',
        text: {
          it: 'Attacco mirato: bersaglio 8, ε = 0.20, α = 0.04, K = 15. Riesci a far diventare il 3 un 8?',
          en: 'Targeted attack: target 8, ε = 0.20, α = 0.04, K = 15. Can you turn the 3 into an 8?',
        },
        apply: { sample: 'd3', eps: 0.2, alpha: 0.04, steps: 15, targeted: true, target: 8 },
        explanation: {
          it: 'Sì: dal passo 5 la rete dice 8, e a fine corsa lo dice con circa 99%. Qui la loss è quella della classe 8 e scende, da circa 20 a circa 0.01: l’attacco non cerca una risposta sbagliata qualunque, ne sceglie una.',
          en: 'Yes: from step 5 the network says 8, and at the end it says so with about 99%. Here the loss is that of class 8 and it falls, from about 20 to about 0.01: the attack does not look for any wrong answer, it picks one.',
        },
      },
      {
        key: 'medium-targeted-small',
        text: {
          it: 'Stesso bersaglio 8, ma con ε = 0.15 e K = 10: basta?',
          en: 'Same target 8, but with ε = 0.15 and K = 10: is it enough?',
        },
        apply: { sample: 'd3', eps: 0.15, alpha: 0.04, steps: 10, targeted: true, target: 8 },
        explanation: {
          it: 'No: la rete continua a dire 3, con circa 74%. Con lo stesso ε = 0.15 l’attacco non mirato aveva già cambiato la classe: imporre una classe precisa chiede un ε più grande che spingere via dalla classe vera.',
          en: 'No: the network keeps saying 3, with about 74%. With the same ε = 0.15 the untargeted attack had already changed the class: forcing a specific class takes a larger ε than pushing away from the true one.',
        },
      },
      {
        key: 'medium-curve',
        text: {
          it: 'Porta ε a 0.10 (K = 10, α = 0.04, attacco non mirato) e leggi sotto il grafico dell’accuratezza quante cifre restano giuste.',
          en: 'Set ε to 0.10 (K = 10, α = 0.04, untargeted) and read below the accuracy chart how many digits stay right.',
        },
        apply: { sample: 'd3', eps: 0.1, alpha: 0.04, steps: 10, targeted: false },
        explanation: {
          it: 'Con il rumore casuale 16 su 16 (il rumore sistema perfino l’ambigua 4/9), con FGSM 7 su 16 e con PGD 3 su 16. A ε = 0.15 le tre cifre diventano 16, 2 e 0. La curva di PGD non sta mai sopra quella di FGSM: è l’attacco più forte.',
          en: 'With random noise 16 out of 16 (the noise even fixes the ambiguous 4/9), with FGSM 7 out of 16 and with PGD 3 out of 16. At ε = 0.15 the three counts become 16, 2 and 0. The PGD curve is never above the FGSM one: it is the stronger attack.',
        },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Perché succede e come difendersi', en: 'Why it happens and how to defend' },
    description: {
      it: 'Due giocattoli. Il primo è lineare: il cambio del punteggio ε‖w‖₁ cresce con la dimensione n. Il secondo è una piccola rete su due lune, addestrata dal vivo in due modi: standard e avversario. Le due reti partono dagli stessi pesi e dagli stessi dati.',
      en: 'Two toys. The first is linear: the score change ε‖w‖₁ grows with the dimension n. The second is a small network on two moons, trained live in two ways: standard and adversarial. The two networks start from the same weights and the same data.',
    },
    params: makeParams({ toy: 'linear', dim: 784, epsLinear: 0.02, epsTrain: 0.3, attack: 'pgd', squares: true }),
    prompts: [
      {
        key: 'hard-linear-784',
        text: {
          it: 'Giocattolo lineare con n = 784 (i pixel di una cifra) e ε = 0.02: il punteggio si ribalta?',
          en: 'Linear toy with n = 784 (the pixels of a digit) and ε = 0.02: does the score flip?',
        },
        apply: { toy: 'linear', dim: 784, epsLinear: 0.02 },
        explanation: {
          it: 'Sì: ‖w‖₁ = 78.1, quindi ε‖w‖₁ = 1.56 e il punteggio passa da 1 a −0.56. Con segni casuali lo stesso ε lo porta solo a 0.94: ε‖w‖₂ = 0.06. Ogni coordinata cambia al più di 0.02, ma 784 piccoli contributi, tutti nella direzione giusta, si sommano.',
          en: 'Yes: ‖w‖₁ = 78.1, so ε‖w‖₁ = 1.56 and the score goes from 1 to −0.56. With random signs the same ε only takes it to 0.94: ε‖w‖₂ = 0.06. Every coordinate changes by at most 0.02, but 784 small contributions, all in the right direction, add up.',
        },
      },
      {
        key: 'hard-linear-16',
        text: {
          it: 'Stesso ε = 0.02, ma n = 16: che cosa cambia?',
          en: 'Same ε = 0.02, but n = 16: what changes?',
        },
        apply: { toy: 'linear', dim: 16, epsLinear: 0.02 },
        explanation: {
          it: 'Il punteggio scende solo a 0.97 (‖w‖₁ = 1.53): non si ribalta. Per farlo servirebbe ε ≈ 0.65, circa 51 volte l’ε che basta con n = 784 (0.0128). L’ε necessario cala quasi come 1/n: in alta dimensione le perturbazioni piccolissime bastano.',
          en: 'The score only goes down to 0.97 (‖w‖₁ = 1.53): it does not flip. It would take ε ≈ 0.65, about 51 times the ε that is enough with n = 784 (0.0128). The ε needed falls almost like 1/n: in high dimension tiny perturbations are enough.',
        },
      },
      {
        key: 'hard-train-03',
        text: {
          it: 'Addestramento avversario con ε = 0.30 e PGD: l’addestramento parte da solo, aspetta il passo 400 e leggi i numeri.',
          en: 'Adversarial training with ε = 0.30 and PGD: the training starts by itself, wait for step 400 and read the numbers.',
        },
        apply: { toy: 'train', epsTrain: 0.3, attack: 'pgd', squares: true },
        explanation: {
          it: 'A passo 400 la rete standard ha accuratezza pulita circa 98% ma sotto attacco PGD con ε = 0.30 scende a circa 75% (circa dieci punti di addestramento hanno il quadrato tratteggiato). Quella avversaria tiene circa 92% sotto attacco, con accuratezza pulita circa 100%. In 2D con ε piccolo la robustezza non costa nulla: la rete avversaria ha un confine più liscio.',
          en: 'At step 400 the standard network has clean accuracy about 98% but under a PGD attack with ε = 0.30 it falls to about 75% (about ten training points have a dashed square). The adversarial one keeps about 92% under attack, with clean accuracy about 100%. In 2D with a small ε robustness costs nothing: the adversarial network has a smoother boundary.',
        },
      },
      {
        key: 'hard-train-05',
        text: {
          it: 'Porta ε a 0.50 (PGD) e aspetta passo 400: i quadrati toccano l’altra luna.',
          en: 'Set ε to 0.50 (PGD) and wait for step 400: the squares touch the other moon.',
        },
        apply: { toy: 'train', epsTrain: 0.5, attack: 'pgd', squares: true },
        explanation: {
          it: 'Ora nessuna rete può essere robusta ovunque: la rete avversaria tiene circa 69% sotto attacco (la standard circa 31%), ma la sua accuratezza pulita scende a circa 95%, sotto il 98% della standard. Il confine che resiste a quadrati così grandi sbaglia qualche punto pulito: è il compromesso fra robustezza e accuratezza.',
          en: 'Now no network can be robust everywhere: the adversarial network keeps about 69% under attack (the standard one about 31%), but its clean accuracy falls to about 95%, below the 98% of the standard one. A boundary that resists squares this large gets a few clean points wrong: this is the trade-off between robustness and accuracy.',
        },
      },
      {
        key: 'hard-train-fgsm',
        text: {
          it: 'Stesso ε = 0.50, ma addestra con FGSM invece di PGD e aspetta passo 400.',
          en: 'Same ε = 0.50, but train with FGSM instead of PGD and wait for step 400.',
        },
        apply: { toy: 'train', epsTrain: 0.5, attack: 'fgsm', squares: true },
        explanation: {
          it: 'Un solo passo non basta: sotto lo stesso attacco PGD a 20 passi la robustezza è circa 43% (con PGD in addestramento era circa 69%) e l’accuratezza pulita scende a circa 93%. Addestrare contro un attacco debole protegge solo da quell’attacco.',
          en: 'A single step is not enough: under the same 20-step PGD attack the robustness is about 43% (with PGD in training it was about 69%) and the clean accuracy falls to about 93%. Training against a weak attack only protects against that attack.',
        },
      },
    ],
  },
];

export const getScenario = (id: AdvScenario['id']): AdvScenario => scenarios.find((s) => s.id === id) ?? scenarios[0];
