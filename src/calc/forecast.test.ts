import { describe, expect, it } from 'vitest';
import { forecastDay } from './forecast';
import { effectiveSales, newWeekPlan } from './plan';
import { setDaySales } from './planEdits';
import { defaultSettings } from '../defaults';

// 2026-12-26 is a Saturday. Previous Saturdays: 12-19, 12-12, 12-05, 11-28, 11-21.
const TARGET = '2026-12-26';
const settings = { forecastWeeks: 4 };

describe('forecastDay', () => {
  it('0 weeks of history → no forecast, manager types sales', () => {
    const f = forecastDay(new Map(), TARGET, settings);
    expect(f.sales).toBeNull();
    expect(f.basis).toEqual({ kind: 'none' });
  });

  it('ignores other weekdays and dates on or after the target', () => {
    const history = new Map([
      ['2026-12-25', 9999], // Friday
      ['2026-12-26', 9999], // the target itself
      ['2027-01-02', 9999], // a later Saturday
    ]);
    expect(forecastDay(history, TARGET, settings).sales).toBeNull();
  });

  it('1 week of history → that day', () => {
    const f = forecastDay(new Map([['2026-12-19', 9000]]), TARGET, settings);
    expect(f.sales).toBe(9000);
    expect(f.basis).toEqual({ kind: 'average', count: 1, weekday: 6, dates: ['2026-12-19'] });
  });

  it('N weeks of history → the average of the most recent N same weekdays', () => {
    const history = new Map([
      ['2026-11-21', 1_000_000], // 5th week back: must be ignored with N = 4
      ['2026-11-28', 8000],
      ['2026-12-05', 9000],
      ['2026-12-12', 10000],
      ['2026-12-19', 11000],
    ]);
    const f = forecastDay(history, TARGET, settings);
    expect(f.sales).toBe(9500);
    expect(f.basis).toEqual({
      kind: 'average',
      count: 4,
      weekday: 6,
      dates: ['2026-11-28', '2026-12-05', '2026-12-12', '2026-12-19'],
    });
  });

  it('N is a setting', () => {
    const history = new Map([
      ['2026-12-05', 9000],
      ['2026-12-12', 10000],
      ['2026-12-19', 11000],
    ]);
    expect(forecastDay(history, TARGET, { forecastWeeks: 2 }).sales).toBe(10500);
    expect(forecastDay(history, TARGET, { forecastWeeks: 8 }).basis).toMatchObject({ count: 3 });
  });

  it('skips gaps: uses the most recent N Saturdays that are stored', () => {
    const history = new Map([
      ['2026-10-31', 7000],
      ['2026-11-07', 8000],
    ]);
    const f = forecastDay(history, TARGET, settings);
    expect(f.sales).toBe(7500);
    expect(f.basis).toMatchObject({ count: 2 });
  });

  it('rounds the average to cents', () => {
    const history = new Map([
      ['2026-12-05', 100],
      ['2026-12-12', 100],
      ['2026-12-19', 101],
    ]);
    expect(forecastDay(history, TARGET, settings).sales).toBe(100.33);
  });
});

describe('manual sales overrides', () => {
  const history = new Map([['2026-12-19', 9000]]);
  const plan = newWeekPlan('2026-12-21', defaultSettings(), history, new Map(), 'now');
  const sat = plan.days[5]!;

  it('the plan stores the forecast for each day', () => {
    expect(sat.date).toBe(TARGET);
    expect(sat.forecast.sales).toBe(9000);
    expect(plan.days[0]!.forecast.sales).toBeNull(); // Monday: no history
  });

  it('an override replaces the forecast and is marked', () => {
    const edited = setDaySales(plan, TARGET, 12000);
    const day = edited.days[5]!;
    expect(effectiveSales(day)).toBe(12000);
    expect(day.salesOverride).toBe(12000);
    expect(day.forecast.sales).toBe(9000); // the original forecast is kept
  });

  it('clearing the override goes back to the forecast', () => {
    const cleared = setDaySales(setDaySales(plan, TARGET, 12000), TARGET, undefined);
    expect(effectiveSales(cleared.days[5]!)).toBe(9000);
    expect(cleared.days[5]!.salesOverride).toBeUndefined();
  });

  it('a day with no history uses the typed number', () => {
    const typed = setDaySales(plan, '2026-12-21', 5000);
    expect(effectiveSales(typed.days[0]!)).toBe(5000);
  });
});
