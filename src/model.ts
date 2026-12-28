// Shared data types for the whole app. No logic lives here.
//
// Units used everywhere:
//   - money is in dollars (number)
//   - labor is in hours (number)
//   - percentages are written as "9.5" meaning 9.5 %
//   - dates are "YYYY-MM-DD" strings (no time zone, so a date never shifts by a day)

export type ISODate = string;

export type Lang = 'en' | 'es';

/** A name the manager can edit in both languages. */
export interface LocalizedName {
  en: string;
  es: string;
}

export interface Section {
  id: string;
  name: LocalizedName;
  /** Share of sales planned for this section, e.g. 2.0 = 2 % of sales. */
  pctOfSales: number;
  /** True until the kitchen manager sets a real percentage. Shown as a "PLACEHOLDER" tag. */
  placeholder: boolean;
}

/**
 * A block of the day. A block covers the hours from its startHour up to the
 * next block's startHour (the last block runs to close). The app uses one block
 * for the whole day (AM/PM until 2026-12-28, see calc/wholeDay.ts); later
 * versions can use hourly blocks with no rewrite of the math.
 */
export interface TimeBlock {
  id: string;
  name: LocalizedName;
  /** 0–23. The first block should start at 0. */
  startHour: number;
}

export interface Settings {
  hourlyRate: number;
  coreTargetPct: number;
  ceilingPct: number;
  /** Yellow "Close" status when total % is within this many percentage points of the ceiling. */
  warningMarginPts: number;
  /** Hours are rounded to a multiple of this, e.g. 0.25. */
  roundingIncrement: number;
  /** N: how many past same-weekdays the forecast averages. */
  forecastWeeks: number;
  blocks: TimeBlock[];
  /** Default split of a day's hours across blocks, by block id, in %. Used when there's no hourly history. */
  defaultSplitPct: Record<string, number>;
  sections: Section[];
}

/** Normalized sales record. The import module turns any file into these; nothing else knows file layouts. */
export interface SalesRecord {
  date: ISODate;
  /** 0–23 */
  hour: number;
  /** Total sales for the hour (dine-in + to-go). NOTE: net vs. gross not yet confirmed. */
  sales: number;
  orderType?: string;
}

/** One day's actual sales total. Exactly one per date. Forecasts read only these. */
export interface DailySales {
  date: ISODate;
  sales: number;
  source: 'import' | 'manual';
  importId?: string;
}

/** One hourly row inside a HourlyDay. */
export interface HourlyRow {
  hour: number;
  sales: number;
  orderType?: string;
}

/** All hourly sales rows for one date, from imports only. Only block splits read these, so nothing uses them while a day is one block. */
export interface HourlyDay {
  date: ISODate;
  importId: string;
  rows: HourlyRow[];
}

export interface ImportRecord {
  id: string;
  fileName: string;
  /** ISO timestamp */
  importedAt: string;
  dateFrom: ISODate;
  dateTo: ISODate;
  rowCount: number;
  dayCount: number;
  replacedDates: ISODate[];
}

export type ForecastBasis =
  | {
      kind: 'average';
      /** How many past same-weekdays were averaged. */
      count: number;
      /** 0 = Sunday … 6 = Saturday */
      weekday: number;
      /** The dates averaged, oldest first. */
      dates: ISODate[];
    }
  | { kind: 'none' };

export interface Forecast {
  /** null when there's no history: the manager must type the day's sales. */
  sales: number | null;
  basis: ForecastBasis;
}

export type SplitBasis =
  | { kind: 'history'; count: number; weekday: number }
  | { kind: 'default' };

export interface SplitSuggestion {
  /** % per block id; adds up to 100. */
  pct: Record<string, number>;
  basis: SplitBasis;
}

/** The inputs for one day of a week plan. */
export interface DayPlan {
  date: ISODate;
  /** The forecast at the time the plan was made (stored so we can compare to actuals later). */
  forecast: Forecast;
  /** The manager's own sales number for the day, if they typed one. */
  salesOverride?: number;
  /** The suggested split across blocks at the time the plan was made (100 % to the whole day). */
  suggestedSplit: SplitSuggestion;
  /** The manager's own split. Only in plans saved before 2026-12-28; removed when they load. */
  splitOverridePct?: Record<string, number>;
}

export type ExtraType = 'training' | 'extra';

/** Training or extra-shift hours. Count toward the ceiling, not the core. */
export interface ExtraEntry {
  id: string;
  date: ISODate;
  hours: number;
  type: ExtraType;
  sectionId?: string;
  note?: string;
}

export interface WeekPlan {
  /** Monday (or whichever day was picked) that starts the 7-day week. One saved plan per weekStart. */
  weekStart: ISODate;
  createdAt: string;
  updatedAt: string;
  /** The settings in force when the plan was made, so old plans keep their numbers. */
  settingsSnapshot: Settings;
  /** Always 7 days, in order. */
  days: DayPlan[];
  /** Only the cells the manager typed. Key: cellKey(sectionId, date, blockId). */
  cellOverrides: Record<string, number>;
  extras: ExtraEntry[];
}
