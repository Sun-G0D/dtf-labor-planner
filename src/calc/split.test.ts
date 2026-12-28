import { describe, expect, it } from 'vitest';
import { blockIndexForHour, suggestSplit } from './split';
import { computeWeek, newWeekPlan, sumHours } from './plan';
import { setDaySplit } from './planEdits';
import { amPmSettings, planWithSales } from './testHelpers';

// The app now uses one block per day; these check the math with two.
const settings = amPmSettings();

function hours(am: number, pm: number): number[] {
  // Put AM sales at noon and PM sales at 6 PM.
  const h = Array<number>(24).fill(0);
  h[12] = am;
  h[18] = pm;
  return h;
}

describe('blocks', () => {
  it('3:59 PM (hour 15) is AM, 4:00 PM (hour 16) is PM', () => {
    expect(blockIndexForHour(settings.blocks, 0)).toBe(0);
    expect(blockIndexForHour(settings.blocks, 15)).toBe(0);
    expect(blockIndexForHour(settings.blocks, 16)).toBe(1);
    expect(blockIndexForHour(settings.blocks, 23)).toBe(1);
  });
  it('the cutoff is a setting', () => {
    const blocks = [settings.blocks[0]!, { ...settings.blocks[1]!, startHour: 15 }];
    expect(blockIndexForHour(blocks, 15)).toBe(1);
  });
});

describe('suggestSplit', () => {
  it('uses the default 40/60 when there is no hourly history', () => {
    expect(suggestSplit(new Map(), ['2026-12-19'], 6, settings)).toEqual({
      pct: { am: 40, pm: 60 },
      basis: { kind: 'default' },
    });
  });

  it("averages each block's share over the forecast's dates", () => {
    const hourly = new Map([
      ['2026-12-12', hours(3000, 7000)], // 30/70
      ['2026-12-19', hours(5000, 5000)], // 50/50
      ['2026-12-05', hours(9000, 1000)], // not in the basis dates: ignored
    ]);
    const s = suggestSplit(hourly, ['2026-12-12', '2026-12-19'], 6, settings);
    expect(s.pct).toEqual({ am: 40, pm: 60 });
    expect(s.basis).toEqual({ kind: 'history', count: 2, weekday: 6 });
  });

  it('only counts dates that have hourly data', () => {
    const hourly = new Map([['2026-12-19', hours(2500, 7500)]]);
    const s = suggestSplit(hourly, ['2026-12-12', '2026-12-19'], 6, settings);
    expect(s.pct).toEqual({ am: 25, pm: 75 });
    expect(s.basis).toMatchObject({ count: 1 });
  });

  it('a newly made plan picks up the hourly split from history', () => {
    const daily = new Map([['2026-12-19', 10000]]);
    const hourly = new Map([['2026-12-19', hours(2500, 7500)]]);
    const plan = newWeekPlan('2026-12-21', settings, daily, hourly, 'now');
    expect(plan.days[5]!.suggestedSplit.pct).toEqual({ am: 25, pm: 75 });
    expect(plan.days[0]!.suggestedSplit.basis).toEqual({ kind: 'default' }); // Monday: no history
  });
});

describe('per-day block splits', () => {
  it('splits each section-day across blocks and adds up to the day', () => {
    // $8,000 day. Wok 1.2 %: 96 / 26 = 3.69 h → 3.75 h → 40/60 → 1.50 + 2.25
    const week = computeWeek(planWithSales([8000, 8000, 8000, 8000, 8000, 8000, 8000], settings));
    const mon = week.days[0]!;
    const byId = Object.fromEntries(
      settings.sections.map((s, i) => [s.id, mon.cells[i]!.map((c) => c.value)]),
    );
    expect(byId.wok).toEqual([1.5, 2.25]);
    expect(byId.noodles).toEqual([1.0, 1.5]); // 2.5 h
    expect(byId.dumplings).toEqual([5.5, 8.25]); // 13.75 h
    expect(byId.prep).toEqual([1.5, 2.25]); // 3.75 h
    expect(byId.boba).toEqual([0.5, 1.0]); // 1.5 h
    expect(byId.dishwashing).toEqual([1.25, 1.75]); // 3.0 h
    expect(byId.bathrooms).toEqual([0.5, 0.5]); // 1.0 h
    expect(mon.sectionTotals).toEqual([3.75, 2.5, 13.75, 3.75, 1.5, 3.0, 1.0]);
    expect(mon.coreHours).toBe(29.25);
    expect(mon.blockTotals).toEqual([11.75, 17.5]);
    expect(sumHours(mon.blockTotals)).toBe(mon.coreHours);
  });

  it("changing one day's split changes only that day", () => {
    const plan = planWithSales([8000, 8000, 8000, 8000, 8000, 8000, 8000], settings);
    const before = computeWeek(plan);
    const after = computeWeek(setDaySplit(plan, '2026-12-22', { am: 70, pm: 30 }));
    const tue = after.days[1]!;
    expect(tue.splitEdited).toBe(true);
    expect(tue.cells[0]!.map((c) => c.value)).toEqual([2.75, 1.0]); // wok 3.75 h = 15 units at 70/30 → 10.5 + 4.5 → tie goes to AM → 11 + 4
    expect(tue.coreHours).toBe(before.days[1]!.coreHours); // the day's total is unchanged
    // Every other day is exactly the same.
    for (const i of [0, 2, 3, 4, 5, 6]) expect(after.days[i]).toEqual(before.days[i]);
  });

  it('days can each have their own split', () => {
    let plan = planWithSales([8000, 8000, 8000, 8000, 8000, 8000, 8000], settings);
    plan = setDaySplit(plan, '2026-12-21', { am: 50, pm: 50 });
    plan = setDaySplit(plan, '2026-12-22', { am: 20, pm: 80 });
    const week = computeWeek(plan);
    expect(week.days[0]!.splitPct).toEqual({ am: 50, pm: 50 });
    expect(week.days[1]!.splitPct).toEqual({ am: 20, pm: 80 });
    expect(week.days[2]!.splitPct).toEqual({ am: 40, pm: 60 });
    expect(week.days[2]!.splitEdited).toBe(false);
  });
});
