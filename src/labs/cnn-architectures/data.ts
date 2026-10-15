/**
 * Static data table of the lab: the ImageNet-1K models of the timeline.
 *
 * SOURCES
 * - acc@1, acc@5, parameters and GFLOPS: the table "Table of all available classification weights" of the torchvision
 *   documentation, https://docs.pytorch.org/vision/stable/models.html (weights `IMAGENET1K_V1`; "accuracies are
 *   reported on ImageNet-1K using single crops"). Copied exactly, accessed on 2026-10-14.
 *   The torchvision weights were RE-TRAINED by the torchvision team with its own recipes, so the numbers differ
 *   (slightly, or a few points for the old models) from the ones printed in the papers.
 * - GFLOPS: as listed by torchvision, per image at the evaluation resolution (multiply-adds counted once, the convention
 *   of the papers: ResNet-50 is about 4 G, EfficientNet-B0 0.39 G).
 * - year: the year of the first public release of the model (competition entry or arXiv). The conference may come a year
 *   later: DenseNet is arXiv 2016 / CVPR 2017, ResNet arXiv 2015 / CVPR 2016, VGG arXiv 2014 / ICLR 2015.
 * - layers: layers with weights, as counted in the papers (AlexNet 5 conv + 3 FC; VGG-16; GoogLeNet "22 layers deep";
 *   ResNet-18/50/152; DenseNet-121; LeNet-5: C1, C3, C5, F6, output). Left empty (null) where there is no single
 *   canonical count (MobileNet, EfficientNet, ConvNeXt are defined by stage tables).
 * - LeNet-5: LeCun et al. 1998, trained on MNIST (not on ImageNet): no ImageNet accuracy, no GFLOPS in the table.
 *   About 60 thousand trainable parameters (60 000 in the original variant, see lesson 4.3).
 * - EfficientNet scaling multipliers (EFFICIENTNET_CONF): torchvision source, torchvision/models/efficientnet.py
 *   (`width_mult`, `depth_mult` of efficientnet_b0 / b4 / b7) and the evaluation crop size of the weights.
 */

export type ModelId =
  | 'lenet5'
  | 'alexnet'
  | 'vgg16'
  | 'googlenet'
  | 'resnet18'
  | 'resnet50'
  | 'resnet152'
  | 'densenet121'
  | 'mobilenet_v2'
  | 'mobilenet_v3_large'
  | 'efficientnet_b0'
  | 'efficientnet_b4'
  | 'efficientnet_b7'
  | 'convnext_tiny'
  | 'convnext_base';

export type BlockId =
  | 'lenet'
  | 'alexnet'
  | 'vgg'
  | 'inception'
  | 'basic'
  | 'bottleneck'
  | 'dense'
  | 'mobilenet'
  | 'mbconv'
  | 'convnext';

export interface ModelEntry {
  id: ModelId;
  name: string;
  /** Short label for the chart (11 px, a few characters). */
  short: string;
  year: number;
  /** Top-1 and top-5 accuracy (%) on ImageNet-1K, single crop; null when the model was not trained on ImageNet. */
  acc1: number | null;
  acc5: number | null;
  /** Parameters in millions. */
  paramsM: number;
  /** Billions of operations per image; null when not listed. */
  gflops: number | null;
  layers: number | null;
  block: BlockId;
  /** The torchvision weights of the numbers above (null for LeNet-5). */
  weights: string | null;
}

/** Chronological order: this is also the order of the model slider. */
export const MODELS: readonly ModelEntry[] = [
  { id: 'lenet5', name: 'LeNet-5', short: 'LeNet-5', year: 1998, acc1: null, acc5: null, paramsM: 0.06, gflops: null, layers: 5, block: 'lenet', weights: null },
  { id: 'alexnet', name: 'AlexNet', short: 'AlexNet', year: 2012, acc1: 56.522, acc5: 79.066, paramsM: 61.1, gflops: 0.71, layers: 8, block: 'alexnet', weights: 'AlexNet_Weights.IMAGENET1K_V1' },
  { id: 'vgg16', name: 'VGG-16', short: 'VGG-16', year: 2014, acc1: 71.592, acc5: 90.382, paramsM: 138.4, gflops: 15.47, layers: 16, block: 'vgg', weights: 'VGG16_Weights.IMAGENET1K_V1' },
  { id: 'googlenet', name: 'GoogLeNet', short: 'GoogLeNet', year: 2014, acc1: 69.778, acc5: 89.53, paramsM: 6.6, gflops: 1.5, layers: 22, block: 'inception', weights: 'GoogLeNet_Weights.IMAGENET1K_V1' },
  { id: 'resnet18', name: 'ResNet-18', short: 'ResNet-18', year: 2015, acc1: 69.758, acc5: 89.078, paramsM: 11.7, gflops: 1.81, layers: 18, block: 'basic', weights: 'ResNet18_Weights.IMAGENET1K_V1' },
  { id: 'resnet50', name: 'ResNet-50', short: 'ResNet-50', year: 2015, acc1: 76.13, acc5: 92.862, paramsM: 25.6, gflops: 4.09, layers: 50, block: 'bottleneck', weights: 'ResNet50_Weights.IMAGENET1K_V1' },
  { id: 'resnet152', name: 'ResNet-152', short: 'ResNet-152', year: 2015, acc1: 78.312, acc5: 94.046, paramsM: 60.2, gflops: 11.51, layers: 152, block: 'bottleneck', weights: 'ResNet152_Weights.IMAGENET1K_V1' },
  { id: 'densenet121', name: 'DenseNet-121', short: 'DenseNet', year: 2016, acc1: 74.434, acc5: 91.972, paramsM: 8.0, gflops: 2.83, layers: 121, block: 'dense', weights: 'DenseNet121_Weights.IMAGENET1K_V1' },
  { id: 'mobilenet_v2', name: 'MobileNetV2', short: 'MNetV2', year: 2018, acc1: 71.878, acc5: 90.286, paramsM: 3.5, gflops: 0.3, layers: null, block: 'mobilenet', weights: 'MobileNet_V2_Weights.IMAGENET1K_V1' },
  { id: 'mobilenet_v3_large', name: 'MobileNetV3-Large', short: 'MNetV3', year: 2019, acc1: 74.042, acc5: 91.34, paramsM: 5.5, gflops: 0.22, layers: null, block: 'mbconv', weights: 'MobileNet_V3_Large_Weights.IMAGENET1K_V1' },
  { id: 'efficientnet_b0', name: 'EfficientNet-B0', short: 'B0', year: 2019, acc1: 77.692, acc5: 93.532, paramsM: 5.3, gflops: 0.39, layers: null, block: 'mbconv', weights: 'EfficientNet_B0_Weights.IMAGENET1K_V1' },
  { id: 'efficientnet_b4', name: 'EfficientNet-B4', short: 'B4', year: 2019, acc1: 83.384, acc5: 96.594, paramsM: 19.3, gflops: 4.39, layers: null, block: 'mbconv', weights: 'EfficientNet_B4_Weights.IMAGENET1K_V1' },
  { id: 'efficientnet_b7', name: 'EfficientNet-B7', short: 'B7', year: 2019, acc1: 84.122, acc5: 96.908, paramsM: 66.3, gflops: 37.75, layers: null, block: 'mbconv', weights: 'EfficientNet_B7_Weights.IMAGENET1K_V1' },
  { id: 'convnext_tiny', name: 'ConvNeXt-Tiny', short: 'ConvNeXt-T', year: 2022, acc1: 82.52, acc5: 96.146, paramsM: 28.6, gflops: 4.46, layers: null, block: 'convnext', weights: 'ConvNeXt_Tiny_Weights.IMAGENET1K_V1' },
  { id: 'convnext_base', name: 'ConvNeXt-Base', short: 'ConvNeXt-B', year: 2022, acc1: 84.062, acc5: 96.87, paramsM: 88.6, gflops: 15.36, layers: null, block: 'convnext', weights: 'ConvNeXt_Base_Weights.IMAGENET1K_V1' },
];

export const MODEL_IDS: readonly ModelId[] = MODELS.map((m) => m.id);

export function getModel(id: ModelId): ModelEntry {
  const found = MODELS.find((m) => m.id === id);
  if (!found) throw new Error(`unknown model ${id}`);
  return found;
}

export const modelIndex = (id: ModelId): number => MODELS.findIndex((m) => m.id === id);

/**
 * EfficientNet-B0/B4/B7 in torchvision: width and depth multipliers of the stages (relative to B0) and the evaluation
 * crop size in pixels (B0: 224). Used to compare the real models with the compound scaling of the paper.
 */
export const EFFICIENTNET_CONF = {
  efficientnet_b0: { width: 1.0, depth: 1.0, resolution: 224 },
  efficientnet_b4: { width: 1.4, depth: 1.8, resolution: 380 },
  efficientnet_b7: { width: 2.0, depth: 3.1, resolution: 600 },
} as const;

/** Compound scaling coefficients found by Tan & Le (2019) for EfficientNet-B0, with α·β²·γ² ≈ 2. */
export const ALPHA = 1.2; // depth
export const BETA = 1.1; // width (NOT the β of normalization or residual branches)
export const GAMMA = 1.15; // resolution
export const BASE_RESOLUTION = 224;
