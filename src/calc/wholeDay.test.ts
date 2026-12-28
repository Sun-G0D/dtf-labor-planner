import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../defaults';
import { cellKey, computeWeek, newWeekPlan, refreshSuggestions } from './plan';
import { addExtra, setCell, setDaySales, setDaySplit } from './planEdits';
import { amPmSettings, planWithSales } from './testHelpers';
import { toWholeDayPlan, toWholeDaySettings } from './wholeDay';

const MON = '2026-12-21';
const TUE = '2026-12-22';
const SALES = [5000, 6000, 6500, 7000, 8000, 9500, 8000];

/** A plan as it was saved before 2026-12-28, with every kind of edit. */
function amPmPlan() {
  let plan = planWithSales(SALES, amPmSettings());
  plan = setDaySplit(plan, TUE, { am: 70, pm: 30 });
  plan = setCell(plan, cellKey('wok', MON, 'pm'), 5.3); // AM left as suggested
  plan = setCell(plan, cellKey('prep', TUE, 'am'), 1);
  plan = setCell(plan, cellKey('prep', TUE, 'pm'), 2);
  plan = setCell(plan, cellKey('boba', TUE, 'am'), 0);
  return addExtra(plan, { id: 'x', date: MON, hours: 4, type: 'training', sectionId: 'wok' });
}

describe('converting AM/PM data to whole days', () => {
  it('settings: only the blocks and their split change', () => {
    expect(toWholeDaySettings(amPmSettings({ hourlyRate: 31 }))).toEqual({ ...defaultSettings(), hourlyRate: 31 });
    const current = defaultSettings();
    expect(toWholeDaySettings(current)).toBe(current);
  });

  it('a plan keeps every total: section, day, week, extras and meter', () => {
    const before = computeWeek(amPmPlan());
    const after = computeWeek(toWholeDayPlan(amPmPlan()));
    expect(after.days.map((d) => d.sectionTotals)).toEqual(before.days.map((d) => d.sectionTotals));
    expect(after.days.map((d) => d.totalHours)).toEqual(before.days.map((d) => d.totalHours));
    expect(after.sales).toBe(before.sales);
    expect(after.meter).toEqual(before.meter);
  });

  it('typed AM/PM hours become one typed number per day; the rest stay suggestions', () => {
    const before = computeWeek(amPmPlan());
    const plan = toWholeDayPlan(amPmPlan());
    expect(plan.cellOverrides).toEqual({
      [cellKey('wok', MON, 'day')]: before.days[0]!.sectionTotals[0],
      [cellKey('prep', TUE, 'day')]: 3,
      [cellKey('boba', TUE, 'day')]: before.days[1]!.sectionTotals[4],
    });
    expect(plan.days.some((d) => d.splitOverridePct)).toBe(false);
  });

  it('converting again changes nothing', () => {
    const once = toWholeDayPlan(amPmPlan());
    expect(toWholeDayPlan(once)).toBe(once);
  });

  it('does not make the app offer "Update suggestions" when nothing else changed', () => {
    const daily = new Map([['2026-12-14', 5200]]);
    const hourly = new Map([['2026-12-14', Array<number>(24).fill(100)]]);
    const old = setDaySales(newWeekPlan(MON, amPmSettings(), daily, hourly, 'now'), TUE, 6000);
    expect(old.days[0]!.suggestedSplit.basis.kind).toBe('history');
    const plan = toWholeDayPlan(old);
    const refreshed = refreshSuggestions(plan, toWholeDaySettings(amPmSettings()), daily, hourly);
    expect(JSON.stringify(refreshed)).toBe(JSON.stringify(plan)); // how session.tsx decides
  });
});
