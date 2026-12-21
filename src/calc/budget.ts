import type { Settings } from '../model';

export interface WeekBudget {
  sales: number;
  coreDollars: number;
  coreHours: number;
  ceilingDollars: number;
  ceilingHours: number;
  /** Hours between the core target and the ceiling: room for training and extras. */
  cushionHours: number;
}

/**
 * Budget for a week's (or day's) sales. Numbers are not rounded here; the
 * screen rounds them for display. The cushion is computed from dollars, so it
 * can differ by 0.01 from subtracting two already-rounded hour figures.
 */
export function budgetFor(
  sales: number,
  settings: Pick<Settings, 'hourlyRate' | 'coreTargetPct' | 'ceilingPct'>,
): WeekBudget {
  const coreDollars = (sales * settings.coreTargetPct) / 100;
  const ceilingDollars = (sales * settings.ceilingPct) / 100;
  const rate = settings.hourlyRate;
  return {
    sales,
    coreDollars,
    coreHours: rate > 0 ? coreDollars / rate : 0,
    ceilingDollars,
    ceilingHours: rate > 0 ? ceilingDollars / rate : 0,
    cushionHours: rate > 0 ? (ceilingDollars - coreDollars) / rate : 0,
  };
}
