import { describe, expect, it } from 'vitest';
import { ALPHA, BETA, EFFICIENTNET_CONF, GAMMA, MODELS, MODEL_IDS, getModel } from './data';
import {
  FLOPS_PER_PHI,
  basicParams,
  bottleneckParams,
  calc,
  clampState,
  compound,
  conf,
  convParams,
  equivalentPhi,
  facts,
  frontierFor,
  groupDigits,
  paretoFrontier,
  receptiveField,
  round,
  separableParams,
  separableRatio,
  stackParams,
  stackedReceptiveField,
  type ArchState,
} from './model';
import { scenarios } from './scenarios';

const state = (changes: Partial<ArchState> = {}): ArchState => ({ ...scenarios[0].params, ...changes });

describe('data table', () => {
  it('has unique ids in chronological order and LeNet-5 first', () => {
    expect(new Set(MODEL_IDS).size).toBe(MODEL_IDS.length);
    expect(MODELS[0].id).toBe('lenet5');
    const years = MODELS.map((m) => m.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  it('has accuracy for every ImageNet model and none for LeNet-5, with top-5 above top-1', () => {
    for (const m of MODELS) {
      if (m.id === 'lenet5') {
        expect(m.acc1).toBeNull();
        expect(m.acc5).toBeNull();
        expect(m.gflops).toBeNull();
        expect(m.weights).toBeNull();
      } else {
        expect(m.acc1).toBeGreaterThan(50);
        expect(m.acc5 as number).toBeGreaterThan(m.acc1 as number);
        expect(m.gflops).toBeGreaterThan(0);
        expect(m.weights).toMatch(/IMAGENET1K_V1$/);
      }
    }
  });

  it('copies the torchvision table exactly (spot checks)', () => {
    expect(getModel('alexnet')).toMatchObject({ acc1: 56.522, acc5: 79.066, paramsM: 61.1, gflops: 0.71 });
    expect(getModel('resnet50')).toMatchObject({ acc1: 76.13, acc5: 92.862, paramsM: 25.6, gflops: 4.09 });
    expect(getModel('efficientnet_b7')).toMatchObject({ acc1: 84.122, acc5: 96.908, paramsM: 66.3, gflops: 37.75 });
    expect(getModel('convnext_base')).toMatchObject({ acc1: 84.062, acc5: 96.87, paramsM: 88.6, gflops: 15.36 });
  });
});

describe('parameter counts', () => {
  it('counts k² weights per input-output pair, plus one bias per output channel', () => {
    expect(convParams(3, 64, 128, false)).toBe(9 * 64 * 128);
    expect(convParams(3, 64, 128, true)).toBe(9 * 64 * 128 + 128);
    expect(convParams(1, 256, 64, false)).toBe(16384);
  });

  it('three stacked 3×3 against one 7×7 with C = 64 (lesson numbers)', () => {
    expect(convParams(7, 64, 64, false)).toBe(200704);
    expect(stackParams(3, 64, false)).toBe(110592);
    expect(convParams(7, 64, 64, true)).toBe(200768);
    expect(stackParams(3, 64, true)).toBe(110784);
    expect(round(stackParams(3, 64, false) / convParams(7, 64, 64, false), 3)).toBe(0.551);
    expect(round(stackParams(3, 64, true) / convParams(7, 64, 64, true), 3)).toBe(0.552);
  });

  it('the receptive field of a stack of n 3×3 convolutions is 2n + 1', () => {
    for (let n = 1; n <= 6; n++) expect(stackedReceptiveField(n)).toBe(receptiveField(Array(n).fill(3), Array(n).fill(1)));
  });

  it('receptive field with strides: stride early grows it faster (lesson 4.2) and VGG-16 reaches 212', () => {
    expect(receptiveField([3, 3, 3], [1, 1, 1])).toBe(7);
    expect(receptiveField([3, 3, 3], [2, 1, 1])).toBe(11);
    expect(receptiveField([3, 3, 3], [1, 1, 2])).toBe(7);
    expect(receptiveField([5, 2, 5, 2], [1, 2, 1, 2])).toBe(16);
    const kernels: number[] = [];
    const strides: number[] = [];
    for (const convs of [2, 2, 3, 3, 3]) {
      kernels.push(...Array(convs).fill(3), 2);
      strides.push(...Array(convs).fill(1), 2);
    }
    expect(receptiveField(kernels, strides)).toBe(212);
  });

  it('bottleneck 256 → 64 → 64 → 256 against two 3×3 at 256 channels', () => {
    expect(bottleneckParams(256, 4, false)).toBe(16384 + 36864 + 16384);
    expect(bottleneckParams(256, 4, false)).toBe(69632);
    expect(basicParams(256, false)).toBe(1179648);
    expect(round(basicParams(256, false) / bottleneckParams(256, 4, false), 1)).toBe(16.9);
    expect(bottleneckParams(256, 4, true)).toBe(70016);
    expect(basicParams(256, true)).toBe(1180160);
  });

  it('depthwise separable: 1/C′ + 1/k² of the standard weights', () => {
    expect(convParams(3, 256, 256, false)).toBe(589824);
    expect(separableParams(3, 256, 256, false)).toBe(9 * 256 + 256 * 256);
    expect(separableParams(3, 256, 256, false)).toBe(67840);
    expect(separableParams(3, 256, 256, false) / convParams(3, 256, 256, false)).toBeCloseTo(separableRatio(3, 256), 12);
    expect(round(separableRatio(3, 256), 4)).toBe(0.115);
    // the ratio does not depend on the input channels
    for (const cIn of [8, 64, 512]) {
      expect(separableParams(5, cIn, 128, false) / convParams(5, cIn, 128, false)).toBeCloseTo(separableRatio(5, 128), 12);
    }
    // with biases: depthwise has C_in biases and pointwise C_out
    expect(separableParams(3, 256, 256, true)).toBe(67840 + 256 + 256);
  });

  it('groups digits with narrow no-break spaces', () => {
    expect(groupDigits(1179648)).toBe('1 179 648');
    expect(groupDigits(999)).toBe('999');
    expect(groupDigits(200704)).toBe('200 704');
  });
});

describe('efficiency frontier', () => {
  it('on GFLOPs: MobileNetV3-L, B0, B4, ConvNeXt-B, B7', () => {
    expect(paretoFrontier('gflops')).toEqual(['mobilenet_v3_large', 'efficientnet_b0', 'efficientnet_b4', 'convnext_base', 'efficientnet_b7']);
  });

  it('on parameters: MobileNetV2, B0, B4, B7', () => {
    expect(paretoFrontier('paramsM')).toEqual(['mobilenet_v2', 'efficientnet_b0', 'efficientnet_b4', 'efficientnet_b7']);
  });

  it('is empty on the year axis and ignores LeNet-5', () => {
    expect(frontierFor('year')).toEqual([]);
    expect(paretoFrontier('paramsM')).not.toContain('lenet5');
  });

  it('every other model is dominated by a frontier model', () => {
    for (const key of ['gflops', 'paramsM'] as const) {
      const front = paretoFrontier(key).map(getModel);
      for (const m of MODELS) {
        if (m.acc1 === null || front.includes(m)) continue;
        const dominated = front.some((f) => (f[key] as number) <= (m[key] as number) && (f.acc1 as number) >= m.acc1!);
        expect(dominated, `${m.id} on ${key}`).toBe(true);
      }
    }
  });

  it('ties in cost go to the better accuracy', () => {
    const a = getModel('resnet18');
    const b = { ...getModel('resnet50'), gflops: a.gflops, acc1: 80 };
    expect(paretoFrontier('gflops', [a, b])).toEqual(['resnet50']);
  });
});

describe('compound scaling', () => {
  it('α·β²·γ² is 1.92, close to 2 but not equal', () => {
    expect(FLOPS_PER_PHI).toBeCloseTo(ALPHA * BETA ** 2 * GAMMA ** 2, 12);
    expect(round(FLOPS_PER_PHI, 3)).toBe(1.92);
  });

  it('φ = 0 is the baseline', () => {
    expect(compound(0)).toMatchObject({ depth: 1, width: 1, resolution: 1, pixels: 224, flops: 1, nominal: 1 });
  });

  it('φ = 7: depth ×3.58, width ×1.95, 596 px, FLOPs ×96.3 against the nominal 128', () => {
    const c = compound(7);
    expect(round(c.depth, 2)).toBe(3.58);
    expect(round(c.width, 2)).toBe(1.95);
    expect(c.pixels).toBe(596);
    expect(round(c.flops, 1)).toBe(96.3);
    expect(c.nominal).toBe(128);
  });

  it('the FLOPs growth falls behind 2^φ as φ grows', () => {
    for (let phi = 1; phi <= 7; phi++) {
      expect(compound(phi).flops / compound(phi).nominal).toBeLessThan(compound(phi - 1).flops / compound(phi - 1).nominal);
    }
  });

  it('the real torchvision B7 is close to φ = 7', () => {
    const c = conf('efficientnet_b7');
    expect(c).toMatchObject({ depth: 3.1, width: 2.0, resolution: 600 });
    expect(round(c!.predicted, 1)).toBe(89);
    expect(round(getModel('efficientnet_b7').gflops! / getModel('efficientnet_b0').gflops!, 1)).toBe(96.8);
    expect(round(equivalentPhi('efficientnet_b7')!, 1)).toBe(7);
    expect(round(equivalentPhi('efficientnet_b4')!, 2)).toBe(3.71);
    expect(equivalentPhi('resnet50')).toBeNull();
    expect(Object.keys(EFFICIENTNET_CONF)).toEqual(['efficientnet_b0', 'efficientnet_b4', 'efficientnet_b7']);
  });
});

describe('facts and clamping', () => {
  it('reads the calculator numbers', () => {
    const c = calc(state({ C: 64, k: 7, n: 3, bias: false }));
    expect(c.single).toBe(200704);
    expect(c.stack).toBe(110592);
    expect(c.singleRF).toBe(7);
    expect(c.stackRF).toBe(7);
  });

  it('reports frontier membership only on the cost axes', () => {
    expect(facts(state({ axis: 'year', model: 'resnet50' })).onFrontier).toBeNull();
    expect(facts(state({ axis: 'gflops', model: 'resnet50' })).onFrontier).toBe(false);
    expect(facts(state({ axis: 'gflops', model: 'efficientnet_b0' })).onFrontier).toBe(true);
  });

  it('clamps values to the slider ranges and falls back to r = 4', () => {
    const s = clampState(state({ C: 9999, k: 1, n: 99, phi: -3, r: 5, cout: 0 }));
    expect(s).toMatchObject({ C: 512, k: 3, n: 6, phi: 0, r: 4, cout: 8 });
  });
});
