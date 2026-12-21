import { describe, expect, it } from 'vitest';
import { allocateUnits, normalizePcts, roundTo, toUnits } from './rounding';

describe('roundTo', () => {
  it('rounds to the nearest quarter hour', () => {
    expect(roundTo(6.1538, 0.25)).toBe(6.25);
    expect(roundTo(6.12, 0.25)).toBe(6.0);
    expect(roundTo(6.125, 0.25)).toBe(6.25); // half rounds up
    expect(roundTo(0, 0.25)).toBe(0);
  });
  it('works with other increments', () => {
    expect(roundTo(6.1538, 0.5)).toBe(6.0);
    expect(roundTo(6.26, 0.1)).toBe(6.3);
    expect(roundTo(6.26, 1)).toBe(6);
  });
  it('is not fooled by float noise', () => {
    // 0.1 + 0.2 + 0.075 is 0.37500000000000006 in floating point
    expect(roundTo(0.1 + 0.2 + 0.075, 0.25)).toBe(0.5);
    expect(toUnits(2.4999999999999996 * 0.25, 0.25)).toBe(3);
  });
  it('rejects a zero increment', () => {
    expect(() => roundTo(1, 0)).toThrow();
  });
});

describe('allocateUnits', () => {
  it('splits 9.5 h at 40/60 into 3.75 + 5.75 (not 3.80 + 5.70)', () => {
    expect(allocateUnits(38, [40, 60])).toEqual([15, 23]);
  });
  it('always adds back to the total', () => {
    for (let total = 0; total <= 200; total++) {
      for (const pcts of [[40, 60], [33.3, 66.7], [50, 50], [10, 20, 30, 40], [100, 0], [0, 100]]) {
        const parts = allocateUnits(total, pcts);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
        parts.forEach((p) => expect(p).toBeGreaterThanOrEqual(0));
      }
    }
  });
  it('breaks ties toward the earlier block, every time', () => {
    expect(allocateUnits(5, [50, 50])).toEqual([3, 2]);
  });
  it('puts everything in the first block when percentages are all zero', () => {
    expect(allocateUnits(8, [0, 0])).toEqual([8, 0]);
  });
});

describe('normalizePcts', () => {
  it('gives 1-decimal percentages adding to 100', () => {
    const p = normalizePcts([1, 2]);
    expect(p).toEqual([33.3, 66.7]);
    expect(p[0]! + p[1]!).toBeCloseTo(100, 10);
  });
  it('scales inputs that do not add to 100', () => {
    expect(normalizePcts([4, 6])).toEqual([40, 60]);
  });
});
