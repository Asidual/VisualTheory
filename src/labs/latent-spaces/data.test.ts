import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIGITS_DIM, DIGITS_N, parseDigits } from './model';

const publicData = (...parts: string[]) => join(import.meta.dirname, '..', '..', '..', 'public', 'data', ...parts);
const read = (...parts: string[]) => JSON.parse(readFileSync(publicData(...parts), 'utf8')) as Record<string, unknown>;

describe('public/data/latent-spaces/digits.json', () => {
  const file = read('latent-spaces', 'digits.json');

  it('is under 500 KB and has the documented header', () => {
    expect(statSync(publicData('latent-spaces', 'digits.json')).size).toBeLessThan(500 * 1024);
    expect(file.lab).toBe('latent-spaces');
    expect(file.count).toBe(DIGITS_N);
    expect(file.dim).toBe(DIGITS_DIM);
    expect(file.levels).toBe(16);
  });

  it('parses into 600 digits of 784 pixels in [0, 1], with a plausible amount of ink', () => {
    const data = parseDigits(file);
    expect(data).not.toBeNull();
    const { x, n, d } = data!;
    expect(x.length).toBe(n * d);
    expect(x.every((v) => v >= 0 && v <= 1)).toBe(true);
    const mean = x.reduce((s, v) => s + v, 0) / x.length;
    expect(mean).toBeGreaterThan(0.08); // MNIST: about 13 % of the maximum intensity
    expect(mean).toBeLessThan(0.18);
    // the corners of an MNIST digit are empty
    for (let i = 0; i < n; i++) expect(x[i * d]).toBe(0);
  });

  it('holds the same first 600 test digits as the labels of the VAE lab (public/data/vae/digits.json)', () => {
    const vae = read('vae', 'digits.json');
    expect(file.labels).toEqual(vae.labels);
    // every class has digits, as many as the VAE lab says
    const counts = Array.from({ length: 10 }, (_, c) => (file.labels as number[]).filter((l) => l === c).length);
    expect(counts.every((c) => c >= 40)).toBe(true);
    expect(counts.reduce((s, c) => s + c, 0)).toBe(DIGITS_N);
  });

  it('the pixels of the 100 digits that the VAE lab also exports agree with these (up to the 16 grey levels)', () => {
    const vae = read('vae', 'digits.json');
    const mine = parseDigits(file)!;
    const selected = vae.selected as number[];
    const bytes = Buffer.from(vae.pixels as string, 'base64');
    let worst = 0;
    selected.forEach((index, row) => {
      for (let p = 0; p < DIGITS_DIM; p++) worst = Math.max(worst, Math.abs(bytes[row * DIGITS_DIM + p] / 255 - mine.x[index * DIGITS_DIM + p]));
    });
    expect(worst).toBeLessThanOrEqual(0.5 / 15 + 1e-9); // rounding to the nearest of 16 levels
  });
});

describe('loading', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('a failed request is not cached: asking again calls fetch again', async () => {
    vi.resetModules();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => file() });
    vi.stubGlobal('fetch', fetchMock);
    const { loadDigits } = await import('./data');
    await expect(loadDigits()).rejects.toThrow('404');
    const data = await loadDigits();
    expect(data.n).toBe(DIGITS_N);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // a successful request is cached
    await loadDigits();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('a file of the wrong shape is an error, not an empty lab', async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ count: 3 }) }));
    const { loadDigits } = await import('./data');
    await expect(loadDigits()).rejects.toThrow('unexpected data format');
  });
});

function file(): unknown {
  return read('latent-spaces', 'digits.json');
}
