import { DRAW, forward, preprocess, renderDrawing, type Activations, type NetworkInput, type Network, type Shift, type Stroke } from './model';
import { templateStrokes, type TemplateId } from './templates';

/** One test digit shipped in `samples.json`, with the Python reference numbers. */
export interface Sample {
  id: string;
  kind: 'clean' | 'ambiguous';
  testIndex: number;
  label: number;
  prediction: number;
  /** 784 integers 0..255, row-major. */
  pixels: number[];
  logits: number[];
  probabilities: number[];
  /** Sums of the post-ReLU conv1, pool1, post-ReLU conv2 and pool2 maps (Python). */
  layerSums: number[];
}

/** Everything a guided prompt can set. */
export interface MnistParams {
  /** Id of the sample digit used as the starting picture, or null. */
  sample: string | null;
  /** Hand-made strokes drawn at the start, or null. */
  template: { id: TemplateId; radius: number } | null;
  /** Translation of the whole drawing, in network pixels [dx, dy]. */
  shift: readonly [number, number];
  /** MNIST-style preprocessing on (true) or off (only reduce to 28 x 28). */
  preprocessing: boolean;
  /** Radius of the brush for new strokes, in canvas pixels. */
  brush: number;
}

export interface Scene {
  base: readonly number[] | null;
  strokes: readonly Stroke[];
  shift: Shift;
  preprocessing: boolean;
}

export function findSample(samples: readonly Sample[], id: string | null): Sample | null {
  return id === null ? null : (samples.find((s) => s.id === id) ?? null);
}

export function sceneFromParams(params: MnistParams, samples: readonly Sample[]): Scene {
  return {
    base: findSample(samples, params.sample)?.pixels ?? null,
    strokes: params.template ? templateStrokes(params.template.id, params.template.radius) : [],
    shift: { dx: params.shift[0], dy: params.shift[1] },
    preprocessing: params.preprocessing,
  };
}

export interface Evaluation {
  raster: Float32Array;
  input: NetworkInput;
  activations: Activations | null;
}

/** From a scene to the network's answer. `activations` is null when the drawing is empty. */
export function evaluate(network: Network, scene: Scene): Evaluation {
  const raster = renderDrawing(scene.base, scene.strokes, scene.shift);
  const input = preprocess(raster, DRAW, scene.preprocessing);
  return { raster, input, activations: input.empty ? null : forward(network, input.image) };
}
