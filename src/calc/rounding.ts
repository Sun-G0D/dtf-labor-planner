// Rounding helpers.
//
// To avoid floating-point surprises (0.1 + 0.2 = 0.30000000000000004), hours are
// converted to whole "units" of the rounding increment (e.g. quarter hours),
// added up as integers, and only turned back into hours for display.

/** Tiny nudge so that values like 2.4999999999 (really 2.5) round the way a person expects. */
const EPS = 1e-9;

/** Number of whole increments nearest to `value` (half rounds up). */
export function toUnits(value: number, increment: number): number {
  if (!(increment > 0)) throw new Error('Rounding increment must be positive');
  const q = value / increment;
  return Math.round(q + (q >= 0 ? EPS : -EPS));
}

export function fromUnits(units: number, increment: number): number {
  // Round to 6 decimals to strip float noise like 3.7500000000000004.
  return Math.round(units * increment * 1e6) / 1e6;
}

/** Round `value` to the nearest multiple of `increment`. */
export function roundTo(value: number, increment: number): number {
  return fromUnits(toUnits(value, increment), increment);
}

/**
 * Divide a whole number of units across parts by percentage, so the parts add
 * up exactly to `totalUnits` ("largest remainder" method).
 *
 * Example: 38 quarter-hours (9.5 h) at 40/60 → 15.2 and 22.8 → floors 15 and 22,
 * one unit left over goes to the larger remainder (0.8) → 15 and 23 (3.75 h + 5.75 h).
 *
 * Ties go to the earlier part, so the result is always the same for the same input.
 * If the percentages add up to 0, everything goes to the first part.
 */
export function allocateUnits(totalUnits: number, pcts: number[]): number[] {
  if (pcts.length === 0) return [];
  const sum = pcts.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 0 || totalUnits === 0) {
    return pcts.map((_, i) => (i === 0 ? totalUnits : 0));
  }
  const sign = totalUnits < 0 ? -1 : 1;
  const total = Math.abs(totalUnits);
  const quotas = pcts.map((p) => (total * Math.max(0, p)) / sum);
  const floors = quotas.map((q) => Math.floor(q + EPS));
  let left = total - floors.reduce((a, b) => a + b, 0);
  const order = quotas
    .map((q, i) => ({ i, rem: q - Math.floor(q + EPS) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (let k = 0; left > 0 && k < order.length; k++, left--) {
    floors[order[k]!.i]! += 1;
  }
  return floors.map((f) => f * sign);
}

/** Percentages rounded to 1 decimal that still add up to exactly 100. */
export function normalizePcts(values: number[]): number[] {
  const units = allocateUnits(1000, values);
  return units.map((u) => u / 10);
}
