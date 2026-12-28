import type { DailySales, HourlyDay, ISODate, SalesRecord } from '../model';
import type { DailyHistory } from './forecast';
import type { HourlyHistory } from './split';

/** Daily totals by date, for the forecast. */
export function toDailyHistory(daily: readonly DailySales[]): DailyHistory {
  return new Map(daily.map((d) => [d.date, d.sales]));
}

/** 24 hourly totals per date (all order types added together), for splitting a day into blocks. */
export function toHourlyHistory(hourly: readonly HourlyDay[]): HourlyHistory {
  const map = new Map<ISODate, number[]>();
  for (const day of hourly) {
    const hours = Array<number>(24).fill(0);
    for (const r of day.rows) hours[r.hour]! += r.sales;
    map.set(day.date, hours);
  }
  return map;
}

/**
 * Group normalized import records by date: the hourly rows plus the day's total.
 * Rows with the same date, hour and order type are added together.
 */
export function groupRecordsByDate(
  records: readonly SalesRecord[],
): Map<ISODate, { total: number; rows: { hour: number; sales: number; orderType?: string }[] }> {
  const byDate = new Map<ISODate, Map<string, { hour: number; sales: number; orderType?: string }>>();
  for (const r of records) {
    let rows = byDate.get(r.date);
    if (!rows) byDate.set(r.date, (rows = new Map()));
    const key = `${r.hour}|${r.orderType ?? ''}`;
    const existing = rows.get(key);
    if (existing) existing.sales = cents(existing.sales + r.sales);
    else rows.set(key, { hour: r.hour, sales: r.sales, ...(r.orderType ? { orderType: r.orderType } : {}) });
  }
  const out = new Map<ISODate, { total: number; rows: { hour: number; sales: number; orderType?: string }[] }>();
  for (const date of [...byDate.keys()].sort()) {
    const rows = [...byDate.get(date)!.values()].sort(
      (a, b) => a.hour - b.hour || (a.orderType ?? '').localeCompare(b.orderType ?? ''),
    );
    out.set(date, { total: cents(rows.reduce((a, r) => a + r.sales, 0)), rows });
  }
  return out;
}

function cents(n: number): number {
  return Math.round(n * 100) / 100;
}
