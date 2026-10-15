import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DIGITS_FILE, loadDigits, parseDigits } from './digits';

const raw = JSON.parse(readFileSync(`public/${DIGITS_FILE}`, 'utf8')) as Record<string, unknown>;

afterEach(() => vi.unstubAllGlobals());

describe('parseDigits (public/data/vae/digits.json, read only)', () => {
  it('reads 100 pictures, 10 per class, class by class, with pixels in [0, 1]', () => {
    const digits = parseDigits(raw)!;
    expect(digits.pictures).toHaveLength(100);
    expect(digits.perClass).toBe(10);
    expect(digits.pictureLabels.slice(60, 70)).toEqual(Array(10).fill(6));
    for (const picture of digits.pictures) {
      expect(picture).toHaveLength(784);
      for (const v of picture) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      expect(picture.some((v) => v > 0.5)).toBe(true);
    }
  });

  it('rejects files with the wrong shape', () => {
    expect(parseDigits(null)).toBeNull();
    expect(parseDigits({})).toBeNull();
    expect(parseDigits({ ...raw, pixels: 'AAAA' })).toBeNull();
    expect(parseDigits({ ...raw, pixels: '***' })).toBeNull();
    expect(parseDigits({ ...raw, labels: [1, 2, 3] })).toBeNull();
    expect(parseDigits({ ...raw, selected: (raw.selected as number[]).slice().reverse() })).toBeNull();
  });
});

describe('loadDigits', () => {
  it('rejects on a failed request, and asks again (no cached failure) the next time', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => raw });
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadDigits()).rejects.toThrow('404');
    const digits = await loadDigits();
    expect(digits.pictures).toHaveLength(100);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // a success is cached: no third request
    await loadDigits();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
