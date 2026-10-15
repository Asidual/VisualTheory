import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { blocks, describeBlock } from './blocks';
import { MODELS, getModel } from './data';
import { facts, groupDigits, round, type ArchState } from './model';
import { getScenario, scenarios, type ArchPrompt, type ArchScenario } from './scenarios';

const after = (s: ArchScenario, p: ArchPrompt): ArchState => ({ ...s.params, ...p.apply });

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('have at least one guided prompt each and at least 3 in total', () => {
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });

  it('have non-empty texts in both languages', () => {
    for (const s of scenarios) {
      for (const lang of langs) {
        expect(s.title[lang].trim()).not.toBe('');
        expect(s.description[lang].trim()).not.toBe('');
        for (const p of s.prompts) {
          expect(p.text[lang].trim()).not.toBe('');
          expect(p.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });

  it('start from the states each scenario is about', () => {
    expect(scenarios[0].params).toMatchObject({ axis: 'year', model: 'alexnet' });
    expect(scenarios[1].params).toMatchObject({ C: 64, k: 7, n: 3, bias: true });
    expect(scenarios[2].params).toMatchObject({ axis: 'gflops', frontier: true });
  });

  it('every prompt promises exactly what the model computes', () => {
    for (const s of scenarios) {
      for (const p of s.prompts) {
        const f = facts(after(s, p));
        for (const [key, want] of Object.entries(p.expect)) {
          const got = f[key];
          if (typeof want === 'number' && typeof got === 'number') expect(got, `${s.id}: ${key}`).toBeCloseTo(want, 6);
          else expect(got, `${s.id}: ${key}`).toEqual(want);
        }
      }
    }
  });

  it('every number quoted by an explanation appears in both languages', () => {
    for (const s of scenarios) {
      for (const p of s.prompts) {
        for (const lang of langs) {
          for (const mention of p.mentions) expect(p.explanation[lang], `${s.id} ${lang}: ${mention}`).toContain(mention);
        }
      }
    }
  });

  it('keeps every state inside the control ranges', () => {
    for (const s of scenarios) {
      for (const state of [s.params, ...s.prompts.map((p) => after(s, p))]) {
        expect(state.C % 8).toBe(0);
        expect(state.cout % 8).toBe(0);
        expect(state.k % 2).toBe(1);
        expect([2, 4, 8]).toContain(state.r);
        expect(state.phi).toBeGreaterThanOrEqual(0);
        expect(state.phi).toBeLessThanOrEqual(7);
        expect(state.n).toBeGreaterThanOrEqual(1);
        expect(MODELS.map((m) => m.id)).toContain(state.model);
      }
    }
  });
});

describe('the numbers in the explanations', () => {
  const E = scenarios[0].prompts;
  const M = scenarios[1].prompts;
  const H = scenarios[2].prompts;

  it('easy 1: AlexNet to ResNet-152', () => {
    const [a, r] = [getModel('alexnet'), getModel('resnet152')];
    expect(round(a.acc1!, 1)).toBe(56.5);
    expect(round(r.acc1!, 1)).toBe(78.3);
    expect(round(r.acc1! - a.acc1!, 1)).toBe(21.8);
    expect([a.layers, r.layers]).toEqual([8, 152]);
    expect(after(scenarios[0], E[0]).model).toBe('resnet152');
  });

  it('easy 2: LeNet-5 has no ImageNet accuracy and about 60 thousand parameters', () => {
    expect(facts(after(scenarios[0], E[1]))).toMatchObject({ acc1: null, paramsM: 0.06 });
  });

  it('easy 3: VGG-16 against GoogLeNet', () => {
    const [v, g] = [getModel('vgg16'), getModel('googlenet')];
    expect(Math.round(v.paramsM / g.paramsM)).toBe(21);
    expect(round(v.acc1!, 1)).toBe(71.6);
    expect(round(g.acc1!, 1)).toBe(69.8);
    expect(round(v.acc1! - g.acc1!, 1)).toBe(1.8);
  });

  it('medium: the counts and ratios quoted', () => {
    const f = [0, 1, 2, 3].map((i) => facts(after(scenarios[1], M[i])));
    expect(round((f[0].stackOverSingle as number) * 100, 1)).toBe(55.1);
    expect([f[0].stackRF, f[0].singleRF]).toEqual([7, 7]);
    expect(round(f[1].stackOverSingle as number, 3)).toBe(0.552);
    expect(round(f[0].stackOverSingle as number, 3)).toBe(0.551);
    expect(round(f[2].basicOverBottleneck as number, 1)).toBe(16.9);
    expect(round(((f[3].separable as number) / (f[3].standard as number)) * 100, 1)).toBe(11.5);
    expect(round(f[3].standardOverSeparable as number, 1)).toBe(8.7);
    expect(groupDigits(f[0].single as number)).toBe('200 704');
  });

  it('hard 1: ResNet-50 is beaten by EfficientNet-B0 on GFLOPs', () => {
    const [r, b0] = [getModel('resnet50'), getModel('efficientnet_b0')];
    expect(round(b0.acc1!, 1)).toBe(77.7);
    expect(round(r.acc1!, 1)).toBe(76.1);
    expect(round(r.gflops! / b0.gflops!, 1)).toBe(10.5);
    expect(facts(after(scenarios[2], H[0])).onFrontier).toBe(false);
  });

  it('hard 2: AlexNet has many parameters and few GFLOPs; 58.6M weights sit in its dense layers', () => {
    const dense = 9216 * 4096 + 4096 + 4096 * 4096 + 4096 + 4096 * 1000 + 1000;
    expect(round(dense / 1e6, 1)).toBe(58.6);
    expect(getModel('alexnet').paramsM).toBe(61.1);
    expect(getModel('resnet18').paramsM).toBe(11.7);
    expect(getModel('alexnet').gflops!).toBeLessThan(getModel('resnet18').gflops!);
  });

  it('hard 3: VGG-16 against MobileNetV3-Large', () => {
    const [v, m] = [getModel('vgg16'), getModel('mobilenet_v3_large')];
    expect(Math.round(v.gflops! / m.gflops!)).toBe(70);
    expect(Math.round(v.paramsM / m.paramsM)).toBe(25);
    expect(round(m.acc1! - v.acc1!, 2)).toBe(2.45);
    expect(round(m.acc1!, 1)).toBe(74);
  });

  it('hard 4: phi = 7 and the real B7', () => {
    const f = facts(after(scenarios[2], H[3]));
    expect(round(f.depth as number, 2)).toBe(3.58);
    expect(round(f.width as number, 2)).toBe(1.95);
    expect(f.pixels).toBe(596);
    expect(round(f.flops as number, 1)).toBe(96.3);
    expect(f.nominal).toBe(128);
    expect(round(f.phiEq as number, 1)).toBe(7);
    expect(f.onFrontier).toBe(true);
  });
});

describe('blocks', () => {
  it('cover every block used by the models', () => {
    for (const m of MODELS) expect(blocks[m.block], m.id).toBeDefined();
  });

  it('describe themselves in both languages', () => {
    for (const spec of Object.values(blocks)) {
      for (const lang of langs) {
        expect(describeBlock(spec, lang).length).toBeGreaterThan(20);
        expect(spec.caption[lang].trim()).not.toBe('');
      }
    }
  });

  it('the bottleneck caption quotes the exact counts', () => {
    for (const lang of langs) {
      expect(blocks.bottleneck.caption[lang]).toContain('69632');
      expect(blocks.bottleneck.caption[lang]).toContain('1179648');
    }
  });
});
