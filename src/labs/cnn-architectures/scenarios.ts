import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ArchState, Facts } from './model';

export type ArchParams = ArchState;

export interface ArchPrompt extends GuidedPromptData<ArchParams> {
  /** Facts of the state after "Try it" (model.facts): checked by scenarios.test.ts. */
  expect: Facts;
  /** Strings that the explanation must contain in both languages (the numbers it quotes); checked by the test. */
  mentions: string[];
}

export type ArchScenario = ScenarioData<ArchParams, ArchPrompt>;

const base: ArchParams = {
  axis: 'year',
  model: 'alexnet',
  frontier: false,
  C: 64,
  k: 7,
  n: 3,
  r: 4,
  cout: 64,
  bias: true,
  phi: 3,
};

export const previewParams: ArchParams = { ...base, model: 'alexnet' };

export const scenarios: ArchScenario[] = [
  {
    id: 'easy',
    title: { it: 'La linea del tempo', en: 'The timeline' },
    description: {
      it: 'Ogni punto è un modello addestrato su ImageNet-1K (numeri della documentazione di torchvision, che ha riaddestrato i modelli: differiscono un poco da quelli degli articoli). Scorri i modelli con il cursore: accuratezza e profondità crescono, e il salto più grande è tra il 2012 (AlexNet) e il 2015 (ResNet). Sotto il grafico vedi il blocco che ogni famiglia ha introdotto.',
      en: 'Every point is a model trained on ImageNet-1K (numbers from the torchvision documentation, which retrained the models: they differ a little from the ones in the papers). Slide through the models: accuracy and depth grow, and the biggest jump is between 2012 (AlexNet) and 2015 (ResNet). Under the chart you see the block each family introduced.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Seleziona ResNet-152 (2015) e confrontala con AlexNet (2012): di quanto è salita l’accuratezza top-1 in tre anni?',
          en: 'Select ResNet-152 (2015) and compare it with AlexNet (2012): by how much did top-1 accuracy rise in three years?',
        },
        apply: { model: 'resnet152', axis: 'year' },
        explanation: {
          it: 'Da 56.5% a 78.3%: 21.8 punti in più, con 152 strati con pesi contro 8. Nelle gare l’errore top-5 era sceso da 15.3% (AlexNet, nell’articolo) a 3.57% (ResNet, insieme di reti): lo stesso salto visto con altre misure.',
          en: 'From 56.5% to 78.3%: 21.8 points more, with 152 layers with weights against 8. In the competitions the top-5 error went from 15.3% (AlexNet, in the paper) to 3.57% (ResNet, an ensemble of networks): the same jump seen with other measures.',
        },
        expect: { acc1: 78.312, layers: 152, year: 2015 },
        mentions: ['56.5%', '78.3%', '21.8', '152', '15.3%', '3.57%'],
      },
      {
        text: {
          it: 'Seleziona LeNet-5 (1998). Perché l’accuratezza top-1 è «—»?',
          en: 'Select LeNet-5 (1998). Why is top-1 accuracy “—”?',
        },
        apply: { model: 'lenet5', axis: 'year' },
        explanation: {
          it: 'LeNet-5 non è mai stata addestrata su ImageNet: legge cifre MNIST di 28×28 pixel in scala di grigi e ha circa 60 mila parametri. Per questo il suo punto sta nella striscia in basso, senza un valore sull’asse dell’accuratezza: confrontare i numeri sarebbe confrontare compiti diversi.',
          en: 'LeNet-5 was never trained on ImageNet: it reads 28×28 grayscale MNIST digits and has about 60 thousand parameters. That is why its point sits in the strip at the bottom, with no value on the accuracy axis: comparing the numbers would compare different tasks.',
        },
        expect: { acc1: null, paramsM: 0.06, year: 1998 },
        mentions: ['28×28'],
      },
      {
        text: {
          it: 'Passa all’asse dei parametri e seleziona VGG-16: GoogLeNet è dello stesso anno (2014). Quanti parametri in meno ha?',
          en: 'Switch to the parameters axis and select VGG-16: GoogLeNet is from the same year (2014). How many fewer parameters does it have?',
        },
        apply: { model: 'vgg16', axis: 'params' },
        explanation: {
          it: 'VGG-16 ha 138.4M parametri e 71.6% di top-1; GoogLeNet ne ha 6.6M e 69.8%: circa 21 volte meno parametri per 1.8 punti in meno. Stesso anno, due idee: la profondità con sole 3×3 contro i rami paralleli con convoluzioni 1×1 che riducono i canali.',
          en: 'VGG-16 has 138.4M parameters and 71.6% top-1; GoogLeNet has 6.6M and 69.8%: about 21 times fewer parameters for 1.8 points less. Same year, two ideas: depth with 3×3 only against parallel branches with 1×1 convolutions that reduce the channels.',
        },
        expect: { paramsM: 138.4, acc1: 71.592 },
        mentions: ['138.4M', '71.6%', '6.6M', '69.8%', '21', '1.8'],
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Il calcolatore', en: 'The calculator' },
    description: {
      it: 'Progetta tu i blocchi e conta i pesi: spiega perché VGG impila convoluzioni 3×3, perché i bottleneck e le convoluzioni separabili fanno risparmiare. I numeri sono esatti: k²·C·C′ pesi per una convoluzione (C canali in ingresso, C′ in uscita), più un bias per canale d’uscita se li conti.',
      en: 'Design the blocks yourself and count the weights: it explains why VGG stacks 3×3 convolutions, and why bottlenecks and separable convolutions save parameters. The numbers are exact: k²·C·C′ weights per convolution (C input channels, C′ output channels), plus one bias per output channel if you count them.',
    },
    params: { ...base },
    prompts: [
      {
        text: {
          it: 'Con C = 64 e senza bias, confronta una 7×7 con tre 3×3 impilate. Chi ha meno pesi, e chi vede di più?',
          en: 'With C = 64 and no biases, compare one 7×7 with three stacked 3×3. Which has fewer weights, and which sees more?',
        },
        apply: { C: 64, k: 7, n: 3, bias: false },
        explanation: {
          it: 'Una 7×7 ha 49·64² = 200704 pesi, tre 3×3 ne hanno 3·9·64² = 110592: il 55.1%. Il campo recettivo è lo stesso: 7 pixel, perché 1 + 3·2 = 7. In più le tre 3×3 hanno tre non linearità invece di una.',
          en: 'One 7×7 has 49·64² = 200704 weights, three 3×3 have 3·9·64² = 110592: 55.1% of them. The receptive field is the same: 7 pixels, because 1 + 3·2 = 7. On top of that the three 3×3 have three nonlinearities instead of one.',
        },
        expect: { single: 200704, stack: 110592, singleRF: 7, stackRF: 7 },
        mentions: ['200704', '110592', '55.1%', '7'],
      },
      {
        text: {
          it: 'Ora conta anche i bias, sempre con C = 64: il confronto cambia?',
          en: 'Now count the biases too, still with C = 64: does the comparison change?',
        },
        apply: { C: 64, k: 7, n: 3, bias: true },
        explanation: {
          it: 'I totali diventano 200768 e 110784: i bias sono 64 per la 7×7 e 3·64 = 192 per la pila (uno per canale d’uscita di ogni strato). Il rapporto passa da 0.551 a 0.552: i bias sono piccoli, ma dimenticarli rende i conti sbagliati.',
          en: 'The totals become 200768 and 110784: the biases are 64 for the 7×7 and 3·64 = 192 for the stack (one per output channel of every layer). The ratio goes from 0.551 to 0.552: biases are small, but forgetting them makes the counts wrong.',
        },
        expect: { single: 200768, stack: 110784 },
        mentions: ['200768', '110784', '192', '0.551', '0.552'],
      },
      {
        text: {
          it: 'Imposta C = 256, larghezza C/4 e nessun bias: confronta due 3×3 con un bottleneck 256 → 64 → 64 → 256.',
          en: 'Set C = 256, width C/4 and no biases: compare two 3×3 convolutions with a 256 → 64 → 64 → 256 bottleneck.',
        },
        apply: { C: 256, r: 4, bias: false },
        explanation: {
          it: 'Due 3×3 a 256 canali costano 2·9·256² = 1179648 pesi; il bottleneck 16384 + 36864 + 16384 = 69632: circa 16.9 volte meno. La 3×3 lavora su soli 64 canali, e il suo costo cresce col quadrato dei canali.',
          en: 'Two 3×3 convolutions at 256 channels cost 2·9·256² = 1179648 weights; the bottleneck 16384 + 36864 + 16384 = 69632: about 16.9 times fewer. The 3×3 works on only 64 channels, and its cost grows with the square of the channels.',
        },
        expect: { basic: 1179648, bottleneck: 69632 },
        mentions: ['1179648', '69632', '16384', '36864', '16.9'],
      },
      {
        text: {
          it: 'Imposta k = 3 e C = C′ = 256 senza bias: quanto risparmia una convoluzione depthwise separabile?',
          en: 'Set k = 3 and C = C′ = 256 with no biases: how much does a depthwise separable convolution save?',
        },
        apply: { C: 256, cout: 256, k: 3, bias: false },
        explanation: {
          it: 'Una convoluzione normale ha 9·256·256 = 589824 pesi; la separabile 9·256 + 256·256 = 67840, cioè il 11.5% = 1/256 + 1/9: circa 8.7 volte meno. Con k = 3 il termine 1/9 domina, quindi il risparmio non può superare 9 volte.',
          en: 'A normal convolution has 9·256·256 = 589824 weights; the separable one 9·256 + 256·256 = 67840, that is 11.5% = 1/256 + 1/9: about 8.7 times fewer. With k = 3 the 1/9 term dominates, so the saving cannot exceed 9 times.',
        },
        expect: { standard: 589824, separable: 67840 },
        mentions: ['589824', '67840', '11.5%', '8.7', '9'],
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'L’efficienza', en: 'Efficiency' },
    description: {
      it: 'Accuratezza contro costo su assi logaritmici: la frontiera è l’insieme dei modelli che nessun altro batte su entrambi gli assi. Sotto, la scalatura composta di EfficientNet: φ fa crescere profondità, larghezza e risoluzione insieme, con α = 1.2, β = 1.1 e γ = 1.15.',
      en: 'Accuracy against cost on logarithmic axes: the frontier is the set of models that no other model beats on both axes. Below, the compound scaling of EfficientNet: φ grows depth, width and resolution together, with α = 1.2, β = 1.1 and γ = 1.15.',
    },
    params: { ...base, axis: 'gflops', frontier: true, model: 'resnet50', phi: 3 },
    prompts: [
      {
        text: {
          it: 'Con la frontiera accesa sull’asse dei GFLOPs, ResNet-50 (2015) ci sta sopra? Chi la batte?',
          en: 'With the frontier on the GFLOPs axis, is ResNet-50 (2015) on it? Who beats it?',
        },
        apply: { axis: 'gflops', frontier: true, model: 'resnet50' },
        explanation: {
          it: 'No: EfficientNet-B0 ha 77.7% con 0.39 GFLOPs, ResNet-50 76.1% con 4.09: più accurata e circa 10.5 volte più leggera. La frontiera è fatta da MobileNetV3-Large, B0, B4, ConvNeXt-Base e B7.',
          en: 'No: EfficientNet-B0 has 77.7% with 0.39 GFLOPs, ResNet-50 76.1% with 4.09: more accurate and about 10.5 times lighter. The frontier is made of MobileNetV3-Large, B0, B4, ConvNeXt-Base and B7.',
        },
        expect: {
          onFrontier: false,
          frontierGflops: 'mobilenet_v3_large,efficientnet_b0,efficientnet_b4,convnext_base,efficientnet_b7',
        },
        mentions: ['77.7%', '0.39', '76.1%', '4.09', '10.5'],
      },
      {
        text: {
          it: 'Passa all’asse dei parametri e seleziona AlexNet: dove finisce rispetto a ResNet-18?',
          en: 'Switch to the parameters axis and select AlexNet: where does it end up compared with ResNet-18?',
        },
        apply: { axis: 'params', frontier: true, model: 'alexnet' },
        explanation: {
          it: 'AlexNet ha 61.1M parametri ma solo 0.71 GFLOPs; ResNet-18 ne ha 11.7M e 1.81 GFLOPs. In AlexNet 58.6M pesi stanno nei tre strati densi, che si usano una volta sola per immagine. Parametri e calcolo sono costi diversi, e la frontiera cambia: sui parametri è MobileNetV2, B0, B4 e B7.',
          en: 'AlexNet has 61.1M parameters but only 0.71 GFLOPs; ResNet-18 has 11.7M and 1.81 GFLOPs. In AlexNet 58.6M weights sit in the three dense layers, which are used only once per image. Parameters and compute are different costs, and the frontier changes: on parameters it is MobileNetV2, B0, B4 and B7.',
        },
        expect: { paramsM: 61.1, gflops: 0.71, onFrontier: false, frontierParams: 'mobilenet_v2,efficientnet_b0,efficientnet_b4,efficientnet_b7' },
        mentions: ['61.1M', '0.71', '11.7M', '1.81', '58.6M'],
      },
      {
        text: {
          it: 'Sull’asse dei GFLOPs, con la frontiera accesa, seleziona VGG-16 e confrontala con MobileNetV3-Large (2019), il punto etichettato più a sinistra.',
          en: 'On the GFLOPs axis, with the frontier on, select VGG-16 and compare it with MobileNetV3-Large (2019), the leftmost labelled point.',
        },
        apply: { axis: 'gflops', frontier: true, model: 'vgg16' },
        explanation: {
          it: 'VGG-16 costa 15.47 GFLOPs e 138.4M parametri per il 71.6% di top-1; MobileNetV3-Large 0.22 GFLOPs e 5.5M per il 74.0%: circa 70 volte meno calcolo, 25 volte meno parametri e 2.45 punti in più. Cinque anni di progetto dei blocchi.',
          en: 'VGG-16 costs 15.47 GFLOPs and 138.4M parameters for 71.6% top-1; MobileNetV3-Large 0.22 GFLOPs and 5.5M for 74.0%: about 70 times less compute, 25 times fewer parameters and 2.45 points more. Five years of block design.',
        },
        expect: { gflops: 15.47, paramsM: 138.4, acc1: 71.592 },
        mentions: ['15.47', '138.4M', '71.6%', '0.22', '5.5M', '74.0%', '70', '25', '2.45'],
      },
      {
        text: {
          it: 'Porta φ a 7 e seleziona EfficientNet-B7: la scalatura composta prevede il vero B7?',
          en: 'Set φ to 7 and select EfficientNet-B7: does the compound scaling predict the real B7?',
        },
        apply: { phi: 7, model: 'efficientnet_b7', axis: 'gflops', frontier: true },
        explanation: {
          it: 'Con φ = 7: profondità ×3.58, larghezza ×1.95, risoluzione 596 pixel, FLOPs ×96.3 (non 2⁷ = 128, perché α·β²·γ² = 1.92 e non 2). Il B7 di torchvision ha profondità ×3.1, larghezza ×2.0 e 600 pixel, e 37.75/0.39 = 96.8 volte i GFLOPs di B0: φ equivalente 7.0.',
          en: 'With φ = 7: depth ×3.58, width ×1.95, resolution 596 pixels, FLOPs ×96.3 (not 2⁷ = 128, because α·β²·γ² = 1.92, not 2). The torchvision B7 has depth ×3.1, width ×2.0 and 600 pixels, and 37.75/0.39 = 96.8 times the GFLOPs of B0: equivalent φ 7.0.',
        },
        expect: { depth: 1.2 ** 7, width: 1.1 ** 7, pixels: 596, flops: (1.2 * 1.1 ** 2 * 1.15 ** 2) ** 7, nominal: 128, onFrontier: true },
        mentions: ['3.58', '1.95', '596', '96.3', '128', '1.92', '3.1', '2.0', '600', '96.8', '7.0'],
      },
    ],
  },
];

export const getScenario = (id: ScenarioId): ArchScenario => scenarios.find((s) => s.id === id) ?? scenarios[0];
