import type { Settings } from '../model';
import { budgetFor } from './budget';

/**
 * ok      – green, comfortably under the ceiling
 * close   – yellow, within the warning margin of the ceiling (or exactly at it)
 * over    – red, above the ceiling
 * nosales – no sales forecast, so percentages can't be worked out
 */
export type MeterStatus = 'ok' | 'close' | 'over' | 'nosales';

export interface MeterReading {
  sales: number;
  coreHours: number;
  extraHours: number;
  totalHours: number;
  /** Core labor as % of sales. null when sales is 0. */
  corePct: number | null;
  /** Core + training + extras as % of sales. null when sales is 0. */
  totalPct: number | null;
  ceilingHours: number;
  /** Hours left before the ceiling (negative = over). */
  hoursLeft: number;
  status: MeterStatus;
}

type MeterSettings = Pick<
  Settings,
  'hourlyRate' | 'coreTargetPct' | 'ceilingPct' | 'warningMarginPts'
>;

/**
 * Status for a total labor cost against the ceiling.
 *
 * Over  if total % >  ceiling
 * Close if total % >= ceiling − margin  (so exactly at the ceiling is "Close", not "Over")
 * OK    otherwise
 *
 * The comparison is done in whole cents, so floating-point noise can't flip a boundary.
 */
export function meterStatus(sales: number, totalHours: number, settings: MeterSettings): MeterStatus {
  if (!(sales > 0)) return 'nosales';
  const costCents = Math.round(totalHours * settings.hourlyRate * 100);
  // sales × pct / 100 dollars = sales × pct cents
  const ceilingCents = Math.round(sales * settings.ceilingPct);
  const closeCents = Math.round(sales * (settings.ceilingPct - Math.max(0, settings.warningMarginPts)));
  if (costCents > ceilingCents) return 'over';
  if (costCents >= closeCents) return 'close';
  return 'ok';
}

export function readMeter(
  sales: number,
  coreHours: number,
  extraHours: number,
  settings: MeterSettings,
): MeterReading {
  const totalHours = coreHours + extraHours;
  const b = budgetFor(sales, settings);
  const pct = (hours: number) => (sales > 0 ? ((hours * settings.hourlyRate) / sales) * 100 : null);
  return {
    sales,
    coreHours,
    extraHours,
    totalHours,
    corePct: pct(coreHours),
    totalPct: pct(totalHours),
    ceilingHours: b.ceilingHours,
    hoursLeft: b.ceilingHours - totalHours,
    status: meterStatus(sales, totalHours, settings),
  };
}
