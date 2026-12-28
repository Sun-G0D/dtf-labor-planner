// Helpers shared by the calc tests. Not used by the app.
import type { Settings, WeekPlan } from '../model';
import { defaultSettings } from '../defaults';
import { newWeekPlan } from './plan';
import { setDaySales } from './planEdits';

export function settingsWith(overrides: Partial<Settings> = {}): Settings {
  return { ...defaultSettings(), ...overrides };
}

/** Settings as they were before 2026-12-28, with each day divided 40/60 into AM and PM (from 4 PM). */
export function amPmSettings(overrides: Partial<Settings> = {}): Settings {
  return settingsWith({
    blocks: [
      { id: 'am', name: { en: 'AM', es: 'AM' }, startHour: 0 },
      { id: 'pm', name: { en: 'PM', es: 'PM' }, startHour: 16 },
    ],
    defaultSplitPct: { am: 40, pm: 60 },
    ...overrides,
  });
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
