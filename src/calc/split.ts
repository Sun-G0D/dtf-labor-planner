import type { ISODate, Settings, SplitSuggestion, TimeBlock } from '../model';
import { normalizePcts } from './rounding';

/** Hourly sales by date: an array of 24 numbers (hour 0–23). Missing hours are 0. */
export type HourlyHistory = ReadonlyMap<ISODate, readonly number[]>;

/** Which block an hour (0–23) belongs to. Hours before the first block's start count as the first block. */
export function blockIndexForHour(blocks: readonly TimeBlock[], hour: number): number {
  let idx = 0;
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i]!.startHour <= hour) idx = i;
  }
  return idx;
}

/**
 * Suggest how to split a day's hours across blocks.
 *
 * Looks at the same past dates the forecast used (`basisDates`). For each one
 * that has hourly sales, it works out each block's share of that day's sales,
 * then averages those shares. If none have hourly data, it uses the default
 * split from Settings.
 */
export function suggestSplit(
  hourly: HourlyHistory,
  basisDates: readonly ISODate[],
  weekdayOfTarget: number,
  settings: Pick<Settings, 'blocks' | 'defaultSplitPct'>,
): SplitSuggestion {
  const blocks = settings.blocks;
  if (blocks.length < 2) return defaultSplit(settings); // whole day: nothing to divide
  const shareSums = blocks.map(() => 0);
  let count = 0;
  for (const d of basisDates) {
    const hours = hourly.get(d);
    if (!hours) continue;
    const perBlock = blocks.map(() => 0);
    let dayTotal = 0;
    hours.forEach((v, h) => {
      perBlock[blockIndexForHour(blocks, h)]! += v;
      dayTotal += v;
    });
    if (dayTotal <= 0) continue;
    perBlock.forEach((v, i) => (shareSums[i]! += v / dayTotal));
    count++;
  }
  if (count === 0) return defaultSplit(settings);
  const pcts = normalizePcts(shareSums.map((s) => (s / count) * 100));
  return {
    pct: Object.fromEntries(blocks.map((b, i) => [b.id, pcts[i]!])),
    basis: { kind: 'history', count, weekday: weekdayOfTarget },
  };
}

export function defaultSplit(settings: Pick<Settings, 'blocks' | 'defaultSplitPct'>): SplitSuggestion {
  const raw = settings.blocks.map((b) => settings.defaultSplitPct[b.id] ?? 0);
  const pcts = normalizePcts(raw);
  return {
    pct: Object.fromEntries(settings.blocks.map((b, i) => [b.id, pcts[i]!])),
    basis: { kind: 'default' },
  };
}
