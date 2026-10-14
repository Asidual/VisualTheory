import { describe, expect, it } from 'vitest';
import { table } from './HeatCanvas';

describe('HeatCanvas colour tables', () => {
  it('viridis runs from dark purple to yellow', () => {
    const lut = table('viridis');
    expect(Array.from(lut.slice(0, 3))).toEqual([68, 1, 84]);
    expect(Array.from(lut.slice(255 * 3, 256 * 3))).toEqual([253, 231, 37]);
  });

  it('viridis midpoint is teal, not a saturated primary', () => {
    const lut = table('viridis');
    const [r, g, b] = Array.from(lut.slice(128 * 3, 129 * 3));
    expect(r).toBeLessThan(60);
    expect(g).toBeGreaterThan(120);
    expect(b).toBeGreaterThan(100);
  });

  it('gray is the identity ramp', () => {
    const lut = table('gray');
    expect(Array.from(lut.slice(100 * 3, 101 * 3))).toEqual([100, 100, 100]);
  });
});
