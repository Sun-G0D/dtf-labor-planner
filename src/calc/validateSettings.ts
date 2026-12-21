import type { Settings } from '../model';

export type SettingsProblem = 'positive' | 'nonNegative' | 'percent' | 'weeks' | 'required';

/**
 * Check settings before saving. Returns a map of field → problem; empty means OK.
 * Field names: "hourlyRate", "coreTargetPct", …, "section.<id>.pct", "section.<id>.name".
 *
 * Sections not adding up to the core target is NOT a problem: the manager may
 * plan above or below it on purpose. The screen shows the difference instead.
 */
export function validateSettings(s: Settings): Record<string, SettingsProblem> {
  const out: Record<string, SettingsProblem> = {};
  const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  if (!isNum(s.hourlyRate) || s.hourlyRate <= 0) out.hourlyRate = 'positive';
  for (const k of ['coreTargetPct', 'ceilingPct'] as const) {
    if (!isNum(s[k]) || s[k] <= 0 || s[k] > 100) out[k] = s[k] > 100 ? 'percent' : 'positive';
  }
  if (!isNum(s.warningMarginPts) || s.warningMarginPts < 0) out.warningMarginPts = 'nonNegative';
  if (!isNum(s.roundingIncrement) || s.roundingIncrement <= 0) out.roundingIncrement = 'positive';
  if (!Number.isInteger(s.forecastWeeks) || s.forecastWeeks < 1 || s.forecastWeeks > 52) out.forecastWeeks = 'weeks';
  for (const b of s.blocks) {
    const v = s.defaultSplitPct[b.id];
    if (!isNum(v) || v < 0 || v > 100) out[`split.${b.id}`] = 'percent';
  }
  for (const sec of s.sections) {
    if (!isNum(sec.pctOfSales) || sec.pctOfSales < 0 || sec.pctOfSales > 100) out[`section.${sec.id}.pct`] = 'percent';
    if (!sec.name.en.trim() && !sec.name.es.trim()) out[`section.${sec.id}.name`] = 'required';
  }
  return out;
}

/** Sum of the sections' % of sales, to 2 decimals. */
export function sectionsTotalPct(s: Settings): number {
  return Math.round(s.sections.reduce((a, x) => a + x.pctOfSales * 100, 0)) / 100;
}
