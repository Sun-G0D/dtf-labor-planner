import type {
  DayPlan,
  ExtraEntry,
  ISODate,
  Section,
  Settings,
  TimeBlock,
  WeekPlan,
} from '../model';
import { budgetFor, type WeekBudget } from './budget';
import { carryOverCombined } from './departments';
import { weekDates, weekday } from './dates';
import { forecastDay, type DailyHistory } from './forecast';
import { readMeter, type MeterReading } from './meter';
import { allocateUnits, fromUnits, toUnits } from './rounding';
import { defaultSplit, suggestSplit, type HourlyHistory } from './split';

// ---------------------------------------------------------------------------
// Keys and small helpers
// ---------------------------------------------------------------------------

export function cellKey(sectionId: string, date: ISODate, blockId: string): string {
  return `${sectionId}|${date}|${blockId}`;
}

/** Add hour values exactly (in hundredths of an hour) so totals never show float noise. */
export function sumHours(values: readonly number[]): number {
  return values.reduce((acc, v) => acc + Math.round(v * 100), 0) / 100;
}

/** The sales figure used for a day: the manager's number if typed, else the forecast. null = missing. */
export function effectiveSales(day: DayPlan): number | null {
  if (day.salesOverride !== undefined) return day.salesOverride;
  return day.forecast.sales;
}

function splitMatchesBlocks(pct: Record<string, number> | undefined, blocks: readonly TimeBlock[]): boolean {
  return !!pct && blocks.every((b) => typeof pct[b.id] === 'number');
}

/** The split used for a day: the manager's if set, else the suggestion, else the default. */
export function effectiveSplit(day: DayPlan, settings: Settings): Record<string, number> {
  if (splitMatchesBlocks(day.splitOverridePct, settings.blocks)) return day.splitOverridePct!;
  if (splitMatchesBlocks(day.suggestedSplit.pct, settings.blocks)) return day.suggestedSplit.pct;
  return defaultSplit(settings).pct;
}

/**
 * Suggested hours for one section on one day, per block.
 *
 * 1. day hours = sales × section % ÷ hourly rate, rounded to the increment
 * 2. those rounded hours are divided across blocks by the split %, each block
 *    rounded to the increment, so the blocks add up exactly to step 1.
 */
export function suggestedSectionHours(
  sales: number | null,
  section: Section,
  splitPct: Record<string, number>,
  settings: Settings,
): number[] {
  const inc = settings.roundingIncrement;
  if (sales === null || !(sales > 0) || !(settings.hourlyRate > 0)) return settings.blocks.map(() => 0);
  const dayHours = (sales * section.pctOfSales) / 100 / settings.hourlyRate;
  const units = toUnits(dayHours, inc);
  const parts = allocateUnits(
    units,
    settings.blocks.map((b) => splitPct[b.id] ?? 0),
  );
  return parts.map((u) => fromUnits(u, inc));
}

// ---------------------------------------------------------------------------
// Computed view of a week (what the screen shows)
// ---------------------------------------------------------------------------

export interface CellView {
  sectionId: string;
  blockId: string;
  date: ISODate;
  suggested: number;
  value: number;
  edited: boolean;
}

export interface DayView {
  date: ISODate;
  sales: number | null;
  salesEdited: boolean;
  splitPct: Record<string, number>;
  splitEdited: boolean;
  /** cells[sectionIndex][blockIndex] */
  cells: CellView[][];
  /** Hours per section for this day (sum of its blocks). */
  sectionTotals: number[];
  /** Hours per block for this day (sum over sections). */
  blockTotals: number[];
  coreHours: number;
  extraHours: number;
  totalHours: number;
  corePct: number | null;
  totalPct: number | null;
  editedCount: number;
}

export interface WeekView {
  settings: Settings;
  days: DayView[];
  sales: number;
  /** Days with no sales number (no forecast and nothing typed). */
  missingSalesDays: ISODate[];
  /** Hours per section for the whole week. */
  sectionTotals: number[];
  coreHours: number;
  extraHours: number;
  totalHours: number;
  budget: WeekBudget;
  meter: MeterReading;
  editedCount: number;
}

export function computeWeek(plan: WeekPlan): WeekView {
  const settings = plan.settingsSnapshot;
  const { sections, blocks } = settings;

  const days: DayView[] = plan.days.map((day) => {
    const sales = effectiveSales(day);
    const splitPct = effectiveSplit(day, settings);
    let editedCount = 0;
    const cells = sections.map((section) => {
      const suggested = suggestedSectionHours(sales, section, splitPct, settings);
      return blocks.map((block, bi) => {
        const key = cellKey(section.id, day.date, block.id);
        const override = plan.cellOverrides[key];
        const edited = override !== undefined;
        if (edited) editedCount++;
        return {
          sectionId: section.id,
          blockId: block.id,
          date: day.date,
          suggested: suggested[bi]!,
          value: edited ? override : suggested[bi]!,
          edited,
        };
      });
    });
    const sectionTotals = cells.map((row) => sumHours(row.map((c) => c.value)));
    const blockTotals = blocks.map((_, bi) => sumHours(cells.map((row) => row[bi]!.value)));
    const coreHours = sumHours(sectionTotals);
    const extraHours = sumHours(extrasOn(plan.extras, day.date).map((e) => e.hours));
    const totalHours = sumHours([coreHours, extraHours]);
    const pct = (h: number) =>
      sales !== null && sales > 0 ? ((h * settings.hourlyRate) / sales) * 100 : null;
    return {
      date: day.date,
      sales,
      salesEdited: day.salesOverride !== undefined,
      splitPct,
      splitEdited: splitMatchesBlocks(day.splitOverridePct, blocks),
      cells,
      sectionTotals,
      blockTotals,
      coreHours,
      extraHours,
      totalHours,
      corePct: pct(coreHours),
      totalPct: pct(totalHours),
      editedCount,
    };
  });

  const sales = Math.round(days.reduce((a, d) => a + Math.round((d.sales ?? 0) * 100), 0)) / 100;
  const sectionTotals = sections.map((_, si) => sumHours(days.map((d) => d.sectionTotals[si]!)));
  const coreHours = sumHours(days.map((d) => d.coreHours));
  // Extras for the week: only those dated inside the week.
  const extraHours = sumHours(days.map((d) => d.extraHours));
  const totalHours = sumHours([coreHours, extraHours]);
  return {
    settings,
    days,
    sales,
    missingSalesDays: days.filter((d) => d.sales === null).map((d) => d.date),
    sectionTotals,
    coreHours,
    extraHours,
    totalHours,
    budget: budgetFor(sales, settings),
    meter: readMeter(sales, coreHours, extraHours, settings),
    editedCount: days.reduce((a, d) => a + d.editedCount, 0),
  };
}

function extrasOn(extras: readonly ExtraEntry[], date: ISODate): ExtraEntry[] {
  return extras.filter((e) => e.date === date);
}

// ---------------------------------------------------------------------------
// Making and refreshing plans
// ---------------------------------------------------------------------------

function suggestDay(
  date: ISODate,
  settings: Settings,
  daily: DailyHistory,
  hourly: HourlyHistory,
): Pick<DayPlan, 'forecast' | 'suggestedSplit'> {
  const forecast = forecastDay(daily, date, settings);
  const basisDates = forecast.basis.kind === 'average' ? forecast.basis.dates : [];
  const suggestedSplit = suggestSplit(hourly, basisDates, weekday(date), settings);
  return { forecast, suggestedSplit };
}

/** A fresh, unedited plan for the week starting `weekStart`. */
export function newWeekPlan(
  weekStart: ISODate,
  settings: Settings,
  daily: DailyHistory,
  hourly: HourlyHistory,
  now: string,
): WeekPlan {
  return {
    weekStart,
    createdAt: now,
    updatedAt: now,
    settingsSnapshot: structuredClone(settings),
    days: weekDates(weekStart).map((date) => ({ date, ...suggestDay(date, settings, daily, hourly) })),
    cellOverrides: {},
    extras: [],
  };
}

/**
 * Re-run the suggestions with the current settings and sales history.
 * Everything the manager typed (cells, sales, splits, training/extras) is kept,
 * except edits that point at a section or block that no longer exists.
 */
export function refreshSuggestions(
  plan: WeekPlan,
  settings: Settings,
  daily: DailyHistory,
  hourly: HourlyHistory,
): WeekPlan {
  const sectionIds = new Set(settings.sections.map((s) => s.id));
  const blockIds = new Set(settings.blocks.map((b) => b.id));
  const dates = new Set(plan.days.map((d) => d.date));
  const typed = carryOverCombined(plan.cellOverrides, plan.extras, settings);
  const cellOverrides: Record<string, number> = {};
  for (const [key, v] of Object.entries(typed.cellOverrides)) {
    const [s, d, b] = key.split('|');
    if (sectionIds.has(s!) && dates.has(d!) && blockIds.has(b!)) cellOverrides[key] = v;
  }
  return {
    ...plan,
    settingsSnapshot: structuredClone(settings),
    days: plan.days.map((day) => {
      const next: DayPlan = { ...day, ...suggestDay(day.date, settings, daily, hourly) };
      if (!splitMatchesBlocks(day.splitOverridePct, settings.blocks)) delete next.splitOverridePct;
      return next;
    }),
    cellOverrides,
    extras: typed.extras,
  };
}

/** True if the plan's saved settings differ from `current`. */
export function settingsDiffer(plan: WeekPlan, current: Settings): boolean {
  return JSON.stringify(plan.settingsSnapshot) !== JSON.stringify(current);
}
