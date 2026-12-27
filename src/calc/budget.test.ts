import { describe, expect, it } from 'vitest';
import { budgetFor } from './budget';
import { defaultSettings } from '../defaults';
import { computeWeek, sumHours } from './plan';
import { planWithSales } from './testHelpers';

describe('worked example from the brief: $50,000 week', () => {
  const b = budgetFor(50_000, defaultSettings());

  it('core target is $4,750 = 182.69 hours at $26', () => {
    expect(b.coreDollars).toBeCloseTo(4750, 6);
    expect(b.coreHours.toFixed(2)).toBe('182.69');
  });

  it('ceiling is $8,050 = 309.62 hours', () => {
    expect(b.ceilingDollars).toBeCloseTo(8050, 6);
    expect(b.ceilingHours.toFixed(2)).toBe('309.62');
  });

  it('cushion is 126.92 hours (computed from dollars)', () => {
    expect(b.cushionHours.toFixed(2)).toBe('126.92');
  });

  it('the rounded grid for a $50,000 week lands near 182.69 hours and adds up exactly', () => {
    const daily = [5000, 6000, 6500, 7000, 8000, 9500, 8000];
    expect(daily.reduce((a, b) => a + b, 0)).toBe(50_000);
    const week = computeWeek(planWithSales(daily));
    expect(week.sales).toBe(50_000);
    expect(week.budget.coreHours.toFixed(2)).toBe('182.69');
    // 49 section-days (7 sections × 7 days), each rounded to the nearest 0.25 h, so at most 49 × 0.125 h away.
    expect(Math.abs(week.coreHours - 182.69)).toBeLessThanOrEqual(49 * 0.125);
    // Every total is the sum of what's shown.
    const allCells = week.days.flatMap((d) => d.cells.flat().map((c) => c.value));
    expect(week.coreHours).toBe(sumHours(allCells));
    expect(week.coreHours).toBe(sumHours(week.sectionTotals));
    expect(week.coreHours).toBe(sumHours(week.days.map((d) => d.coreHours)));
  });
});

describe('budget edge cases', () => {
  it('zero sales gives zero budget', () => {
    const b = budgetFor(0, defaultSettings());
    expect(b.coreHours).toBe(0);
    expect(b.ceilingHours).toBe(0);
  });
  it('zero hourly rate does not divide by zero', () => {
    const b = budgetFor(1000, { ...defaultSettings(), hourlyRate: 0 });
    expect(b.coreHours).toBe(0);
  });
});
