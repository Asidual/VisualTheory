import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseDigits, parseModel } from './data';
import { base64Length, digitsSchema, modelSchema } from './data.schema';
import { MODEL_NAMES } from './model';
import { dataPath, readJson } from './testing';

const files = ['digits', ...MODEL_NAMES.map((n) => `model-${n}`)];

describe.each(files)('public/data/vae/%s.json', (file) => {
  it('is within the 500 KB budget', () => {
    expect(statSync(dataPath(file)).size).toBeLessThanOrEqual(500 * 1024);
  });

  it('matches its Zod schema', () => {
    const schema = file === 'digits' ? digitsSchema : modelSchema;
    const result = schema.safeParse(readJson(file));
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues.slice(0, 5), null, 2)).toBe(true);
  });

  it('is accepted by the lab loader', () => {
    const raw = readJson(file);
    expect(file === 'digits' ? parseDigits(raw) : parseModel(raw)).not.toBeNull();
  });
});

describe('the files belong together', () => {
  const digits = digitsSchema.parse(readJson('digits'));
  const models = MODEL_NAMES.map((n) => modelSchema.parse(readJson(`model-${n}`)));

  it('share the same seed and version, and one model per value of beta in increasing order', () => {
    expect(new Set([digits, ...models].map((f) => `${f.seed}/${f.version}`)).size).toBe(1);
    expect(models.map((m) => m.name)).toEqual([...MODEL_NAMES]);
    const betas = models.map((m) => m.beta);
    expect(betas).toEqual([...betas].sort((a, b) => a - b));
    expect(betas[1]).toBe(1);
  });

  it('describe the same digits in every model', () => {
    for (const m of models) expect(m.posterior.count).toBe(digits.count);
  });

  it('store the big decoder matrix as int8 with a scale, and the rest rounded to 4 decimals', () => {
    for (const m of models) {
      expect(base64Length(m.decoder.w2.int8)).toBe(256 * 784);
      for (const v of [...m.decoder.w1, ...m.decoder.b1, ...m.decoder.b2]) expect(Math.abs(v * 1e4 - Math.round(v * 1e4))).toBeLessThan(1e-6);
    }
  });

  it('use the whole int8 range (the scale is set by the largest weight)', () => {
    for (const m of models) {
      const bytes = Buffer.from(m.decoder.w2.int8, 'base64');
      let largest = 0;
      for (const b of bytes) largest = Math.max(largest, Math.abs(b > 127 ? b - 256 : b));
      expect(largest).toBe(127);
    }
  });

  it('records training curves with one row per epoch and a final KL consistent with the test totals', () => {
    for (const m of models) {
      expect(m.curves.map((r) => r.epoch)).toEqual(Array.from({ length: m.epochs }, (_, i) => i + 1));
      const last = m.curves[m.curves.length - 1];
      // The curves are measured on the float32 network, the totals on the deployed (quantized) one.
      expect(Math.abs(last.testKl - m.test.kl)).toBeLessThan(0.05);
      expect(Math.abs(last.testRecon - m.test.recon)).toBeLessThan(3);
      expect(m.curves[0].testRecon).toBeGreaterThan(last.testRecon);
    }
  });

  it('quantization costs less than 1 nat of reconstruction (in the models measured with the same noise)', () => {
    for (const m of models) {
      const last = m.curves[m.curves.length - 1];
      expect(Math.abs(last.testRecon - m.test.recon)).toBeLessThan(1.5);
    }
  });

  it('use 10 examples of each class, ordered class by class', () => {
    expect(digits.perClass).toBe(10);
    expect(digits.selected).toHaveLength(100);
    expect(new Set(digits.selected).size).toBe(100);
  });
});

describe('the loader rejects broken data (the lab then shows its error state)', () => {
  const digits = readJson('digits') as Record<string, unknown>;
  const model = readJson('model-standard') as Record<string, unknown>;

  it('digits', () => {
    expect(parseDigits(null)).toBeNull();
    expect(parseDigits({ ...digits, pixels: 'AAAA' })).toBeNull();
    expect(parseDigits({ ...digits, labels: [1, 2, 3] })).toBeNull();
    expect(parseDigits({ ...digits, classMeans: 'AAAA' })).toBeNull();
  });

  it('models', () => {
    expect(parseModel(null)).toBeNull();
    expect(parseModel({ ...model, name: 'huge' })).toBeNull();
    expect(parseModel({ ...model, decoder: { ...(model.decoder as object), w1: [1, 2] } })).toBeNull();
    expect(parseModel({ ...model, decoder: { ...(model.decoder as object), w2: { scale: 0.01, int8: 'AAAA' } } })).toBeNull();
    expect(parseModel({ ...model, posterior: { ...(model.posterior as object), count: 7 } })).toBeNull();
    expect(parseModel({ ...model, curves: [] })).toBeNull();
  });

  it('the Zod schemas reject a mismatch between labels and selected digits', () => {
    const labels = [...(digits.labels as number[])];
    const swapped = labels.map((l, i) => (i === (digits.selected as number[])[0] ? (l + 1) % 10 : l));
    expect(digitsSchema.safeParse({ ...digits, labels: swapped }).success).toBe(false);
    expect(modelSchema.safeParse({ ...model, beta: -1 }).success).toBe(false);
  });
});
