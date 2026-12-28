import type { DayPlan, Settings, TimeBlock, WeekPlan } from '../model';
import { cellKey, computeWeek } from './plan';
import { defaultSplit } from './split';

// Change of 2026-12-28: a day is planned as a whole, not divided into AM and PM
// (it confused managers). The math still works on a list of blocks; the list now
// has one. Settings and plans saved with AM/PM are converted here when loaded.

export const WHOLE_DAY_ID = 'day';

export const wholeDayBlocks = (): TimeBlock[] => [
  { id: WHOLE_DAY_ID, name: { en: 'Hours', es: 'Horas' }, startHour: 0 },
];
export const wholeDaySplitPct = (): Record<string, number> => ({ [WHOLE_DAY_ID]: 100 });

export function toWholeDaySettings(settings: Settings): Settings {
  if (settings.blocks.length < 2) return settings;
  return { ...settings, blocks: wholeDayBlocks(), defaultSplitPct: wholeDaySplitPct() };
}

/**
 * Convert a plan made with AM/PM. No total changes: suggestions were always worked
 * out for the whole day first, and where the manager typed AM or PM hours, the
 * day's box gets AM + PM as they were on screen, marked as typed.
 */
export function toWholeDayPlan(plan: WeekPlan): WeekPlan {
  if (!(plan.settingsSnapshot?.blocks?.length > 1)) return plan;
  const settingsSnapshot = toWholeDaySettings(plan.settingsSnapshot);
  const cellOverrides: Record<string, number> = {};
  for (const day of computeWeek(plan).days) {
    day.cells.forEach((row, si) => {
      if (row.some((c) => c.edited)) {
        cellOverrides[cellKey(row[0]!.sectionId, day.date, WHOLE_DAY_ID)] = day.sectionTotals[si]!;
      }
    });
  }
  return {
    ...plan,
    settingsSnapshot,
    days: plan.days.map((day) => {
      const next: DayPlan = { ...day, suggestedSplit: defaultSplit(settingsSnapshot) };
      delete next.splitOverridePct;
      return next;
    }),
    cellOverrides,
  };
}
