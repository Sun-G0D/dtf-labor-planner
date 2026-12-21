import type { Forecast, ISODate, Settings } from '../model';
import { addDays, weekday } from './dates';

/** Actual daily sales totals by date. */
export type DailyHistory = ReadonlyMap<ISODate, number>;

/** How far back to look for same-weekdays, at most (about 2 years). */
const MAX_LOOKBACK_WEEKS = 104;

/**
 * Forecast one day's sales.
 *
 * Version 1 model: the average of actual sales on the same weekday, over the
 * most recent N of those weekdays found in stored history before `date`
 * (N = settings.forecastWeeks). Using "most recent N found" rather than
 * "exactly the last N calendar weeks" means a plan made two weeks ahead, or
 * with a gap in the data, still gets a forecast. The basis lists the dates
 * used so the screen can show what it's based on.
 *
 * This is the one place to swap in a smarter model later (seasons, holidays,
 * trends). Keep the signature: (history, date, settings) → { sales, basis }.
 */
export function forecastDay(
  history: DailyHistory,
  date: ISODate,
  settings: Pick<Settings, 'forecastWeeks'>,
): Forecast {
  const n = Math.max(0, Math.floor(settings.forecastWeeks));
  const used: ISODate[] = [];
  for (let w = 1; w <= MAX_LOOKBACK_WEEKS && used.length < n; w++) {
    const d = addDays(date, -7 * w);
    if (history.has(d)) used.push(d);
  }
  if (used.length === 0) return { sales: null, basis: { kind: 'none' } };
  const total = used.reduce((sum, d) => sum + (history.get(d) ?? 0), 0);
  const sales = Math.round((total / used.length) * 100) / 100;
  return {
    sales,
    basis: { kind: 'average', count: used.length, weekday: weekday(date), dates: used.reverse() },
  };
}
