// Helpers shared by the calc tests. Not used by the app.
import type { Settings, WeekPlan } from '../model';
import { defaultSettings } from '../defaults';
import { newWeekPlan } from './plan';
import { setDaySales } from './planEdits';

export function settingsWith(overrides: Partial<Settings> = {}): Settings {
  return { ...defaultSettings(), ...overrides };
}

/** A plan with no history and the given sales typed for each of the 7 days. */
export function planWithSales(
  dailySales: number[],
  settings: Settings = defaultSettings(),
  weekStart = '2026-12-21',
): WeekPlan {
  let plan = newWeekPlan(weekStart, settings, new Map(), new Map(), '2026-12-20T00:00:00.000Z');
  plan.days.forEach((d, i) => {
    plan = setDaySales(plan, d.date, dailySales[i]);
  });
  return plan;
}
