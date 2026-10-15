import type { Lang, LangText } from '../../i18n';
import type { BlockId } from './data';

/** Kind of operation: decides the color of a box (see the legend of the lab). */
export type BoxKind = 'conv' | 'pool' | 'plain' | 'join';

export interface Box {
  text: LangText;
  kind: BoxKind;
}

export interface BlockSpec {
  id: BlockId;
  title: LangText;
  /** One sentence: what is new in this block and why it matters. */
  caption: LangText;
  /** Parallel branches between the input and the end of the block (one branch = a chain). */
  branches: Box[][];
  /** The input also travels around the branches (skip connection) to the join. */
  skip?: boolean;
  /** How the branches (and the skip) are merged. */
  join?: 'add' | 'concat';
}

const same = (text: string): LangText => ({ it: text, en: text });
const conv = (text: string | LangText): Box => ({ text: typeof text === 'string' ? same(text) : text, kind: 'conv' });
const pool = (text: string | LangText): Box => ({ text: typeof text === 'string' ? same(text) : text, kind: 'pool' });
const plain = (text: string | LangText): Box => ({ text: typeof text === 'string' ? same(text) : text, kind: 'plain' });

export const blocks: Record<BlockId, BlockSpec> = {
  lenet: {
    id: 'lenet',
    title: { it: 'LeNet-5: convoluzione e pooling', en: 'LeNet-5: convolution and pooling' },
    caption: {
      it: 'Il modello di tutte le CNN classiche: convoluzione 5×5, pooling, ancora convoluzione e pooling, poi strati densi. Meno di 100 mila parametri.',
      en: 'The template of every classic CNN: 5×5 convolution, pooling, convolution and pooling again, then dense layers. Fewer than 100 thousand parameters.',
    },
    branches: [[conv('5×5 conv, 6'), pool({ it: 'pooling 2×2', en: 'pool 2×2' }), conv('5×5 conv, 16'), pool({ it: 'pooling 2×2', en: 'pool 2×2' }), plain({ it: 'strati densi', en: 'dense layers' })]],
  },
  alexnet: {
    id: 'alexnet',
    title: { it: 'AlexNet: ReLU, dropout, kernel grandi', en: 'AlexNet: ReLU, dropout, big kernels' },
    caption: {
      it: 'Il primo strato guarda finestre 11×11 con passo 4 e riduce subito la risoluzione; ogni convoluzione è seguita da ReLU e i due strati densi usano il dropout.',
      en: 'The first layer looks at 11×11 windows with stride 4 and cuts the resolution at once; every convolution is followed by a ReLU and the two dense layers use dropout.',
    },
    branches: [
      [
        conv({ it: '11×11 conv, passo 4', en: '11×11 conv, stride 4' }),
        plain('ReLU'),
        pool('max pool 3×3'),
        conv('5×5 conv'),
        conv({ it: '3 conv 3×3', en: '3 convs 3×3' }),
        plain({ it: 'FC + dropout', en: 'FC + dropout' }),
      ],
    ],
  },
  vgg: {
    id: 'vgg',
    title: { it: 'VGG: una pila di convoluzioni 3×3', en: 'VGG: a stack of 3×3 convolutions' },
    caption: {
      it: 'Solo convoluzioni 3×3 e pooling 2×2, ripetuti in cinque tappe con 64, 128, 256, 512, 512 canali. Due 3×3 vedono quanto una 5×5, tre quanto una 7×7, con meno pesi.',
      en: 'Only 3×3 convolutions and 2×2 pooling, repeated in five stages with 64, 128, 256, 512, 512 channels. Two 3×3 see as much as one 5×5, three as much as one 7×7, with fewer weights.',
    },
    branches: [[conv('3×3 conv'), conv('3×3 conv'), conv('3×3 conv'), pool({ it: 'pooling 2×2', en: 'max pool 2×2' })]],
  },
  inception: {
    id: 'inception',
    title: { it: 'Modulo Inception: rami in parallelo', en: 'Inception module: parallel branches' },
    caption: {
      it: 'Quattro rami guardano la stessa mappa con finestre 1×1, 3×3, 5×5 e un pooling; le convoluzioni 1×1 iniziali riducono i canali e tengono basso il costo. Le uscite si concatenano.',
      en: 'Four branches look at the same map with 1×1, 3×3, 5×5 windows and a pooling; the 1×1 convolutions in front reduce the channels and keep the cost low. The outputs are concatenated.',
    },
    branches: [
      [conv('1×1')],
      [conv({ it: '1×1 riduci', en: '1×1 reduce' }), conv('3×3')],
      [conv({ it: '1×1 riduci', en: '1×1 reduce' }), conv('5×5')],
      [pool({ it: 'pool 3×3', en: 'pool 3×3' }), conv('1×1')],
    ],
    join: 'concat',
  },
  basic: {
    id: 'basic',
    title: { it: 'Blocco residuo base (ResNet-18)', en: 'Basic residual block (ResNet-18)' },
    caption: {
      it: 'Due convoluzioni 3×3 e una scorciatoia che somma l’ingresso all’uscita: il blocco impara solo la correzione (lezione 3.5).',
      en: 'Two 3×3 convolutions and a shortcut that adds the input to the output: the block only learns the correction (lesson 3.5).',
    },
    branches: [[conv('3×3 conv'), conv('3×3 conv')]],
    skip: true,
    join: 'add',
  },
  bottleneck: {
    id: 'bottleneck',
    title: { it: 'Blocco bottleneck (ResNet-50/152)', en: 'Bottleneck block (ResNet-50/152)' },
    caption: {
      it: 'Una 1×1 riduce i canali (256 → 64), la 3×3 lavora sui pochi canali, una 1×1 li riporta a 256; la scorciatoia somma. Costa 69632 pesi contro 1179648 di due 3×3 a 256 canali.',
      en: 'A 1×1 reduces the channels (256 → 64), the 3×3 works on the few channels, a 1×1 brings them back to 256; the shortcut adds. It costs 69632 weights against 1179648 for two 3×3 at 256 channels.',
    },
    branches: [[conv('1×1, 64'), conv('3×3, 64'), conv('1×1, 256')]],
    skip: true,
    join: 'add',
  },
  dense: {
    id: 'dense',
    title: { it: 'Strato DenseNet: concatenazione', en: 'DenseNet layer: concatenation' },
    caption: {
      it: 'Lo strato non somma ma concatena: le sue g nuove mappe (g è il tasso di crescita) si attaccano a tutte quelle che esistono già, e ogni strato successivo le vede tutte.',
      en: 'The layer does not add but concatenates: its g new maps (g is the growth rate) are attached to all the existing ones, and every later layer sees them all.',
    },
    branches: [[conv('1×1, 4g'), conv('3×3, g')]],
    skip: true,
    join: 'concat',
  },
  mobilenet: {
    id: 'mobilenet',
    title: { it: 'MobileNet: convoluzione separabile', en: 'MobileNet: separable convolution' },
    caption: {
      it: 'La 3×3 depthwise filtra ogni canale per conto suo, la 1×1 pointwise li mescola: insieme costano 1/C′ + 1/k² di una convoluzione normale. La V2 le incornicia tra due 1×1 e una scorciatoia.',
      en: 'The depthwise 3×3 filters every channel on its own, the pointwise 1×1 mixes them: together they cost 1/C′ + 1/k² of a normal convolution. V2 wraps them between two 1×1 convolutions and a shortcut.',
    },
    branches: [[conv({ it: '1×1 espandi ×6', en: '1×1 expand ×6' }), conv({ it: '3×3 depthwise', en: '3×3 depthwise' }), conv({ it: '1×1 pointwise', en: '1×1 pointwise' })]],
    skip: true,
    join: 'add',
  },
  mbconv: {
    id: 'mbconv',
    title: { it: 'MBConv (EfficientNet, MobileNetV3)', en: 'MBConv (EfficientNet, MobileNetV3)' },
    caption: {
      it: 'Il blocco di MobileNetV2 con in più un piccolo «squeeze-and-excitation» che pesa i canali. EfficientNet ripete questo blocco e ne scala profondità, larghezza e risoluzione insieme.',
      en: 'The MobileNetV2 block plus a small squeeze-and-excitation that weighs the channels. EfficientNet repeats this block and scales depth, width and resolution together.',
    },
    branches: [
      [
        conv({ it: '1×1 espandi ×6', en: '1×1 expand ×6' }),
        conv({ it: '3×3 depthwise', en: '3×3 depthwise' }),
        plain({ it: 'squeeze-excite', en: 'squeeze-excite' }),
        conv({ it: '1×1 proietta', en: '1×1 project' }),
      ],
    ],
    skip: true,
    join: 'add',
  },
  convnext: {
    id: 'convnext',
    title: { it: 'Blocco ConvNeXt', en: 'ConvNeXt block' },
    caption: {
      it: 'Una CNN «modernizzata»: depthwise 7×7, normalizzazione di strato, due 1×1 con espansione 4× e GELU, come il blocco di un Transformer, più la scorciatoia.',
      en: 'A “modernized” CNN: depthwise 7×7, layer normalization, two 1×1 convolutions with 4× expansion and GELU, like a Transformer block, plus the shortcut.',
    },
    branches: [
      [conv({ it: '7×7 depthwise', en: '7×7 depthwise' }), plain('LayerNorm'), conv('1×1, 4C'), plain('GELU'), conv('1×1, C')],
    ],
    skip: true,
    join: 'add',
  },
};

/** Text of the box, a plain string in the given language. */
export const boxText = (box: Box, lang: Lang): string => box.text[lang];

/** Spoken description of a block (for aria-label): sequence of boxes, branches and joins. */
export function describeBlock(spec: BlockSpec, lang: Lang): string {
  const chains = spec.branches.map((chain) => chain.map((b) => boxText(b, lang)).join(lang === 'it' ? ', poi ' : ', then '));
  const parallel =
    spec.branches.length > 1
      ? (lang === 'it' ? 'rami in parallelo: ' : 'parallel branches: ') + chains.join(' | ')
      : chains[0];
  const join = spec.join === 'concat' ? (lang === 'it' ? ' Le uscite sono concatenate.' : ' The outputs are concatenated.') : spec.join === 'add' ? (lang === 'it' ? ' L’uscita è sommata.' : ' The output is added.') : '';
  const skip = spec.skip ? (lang === 'it' ? ' L’ingresso passa anche per la scorciatoia.' : ' The input also takes the shortcut.') : '';
  return `${spec.title[lang]}. ${parallel}.${skip}${join}`;
}
