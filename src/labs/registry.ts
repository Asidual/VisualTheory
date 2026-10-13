export const labIds = [
  'vectors-matrices',
  'dot-product',
  'derivatives-chain-rule',
  'gradient',
  'probability-information',
  'perceptron',
  'activation-functions',
  'mlp',
  'space-warping',
  'loss-functions',
  'gradient-descent',
  'backpropagation',
  'overfitting',
  'convolution',
  'word-embeddings',
  'self-attention',
  'sampling',
] as const;

export type LabId = (typeof labIds)[number];
