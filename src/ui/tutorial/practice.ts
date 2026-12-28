import { addDays, nextMonday, todayLocal, weekday } from '../../calc/dates';
import { groupRecordsByDate, toDailyHistory } from '../../calc/history';
import { newWeekPlan } from '../../calc/plan';
import { SALES_IMPORT_ENABLED } from '../../features';
import type { DailySales, ISODate, SalesRecord, Settings } from '../../model';
import { openIdbStorage, type AppStorage } from '../../storage';

// The tutorial runs the real screens on a separate database filled with MADE-UP
// sales, so people can press anything without touching their own data.

const PRACTICE_DB = 'dtf-labor-planner-practice';
export const PRACTICE_FILE_NAME = 'practice-sales.csv';

// Made-up sales by weekday (0 = Sunday) and an hourly shape for 11:00–21:00.
const DAILY = [9500, 6000, 5800, 6200, 6800, 9000, 10500];
const FIRST_HOUR = 11;
const SHAPE = [7, 11, 10, 7, 5, 5, 7, 12, 12, 9, 5];
const SHAPE_SUM = SHAPE.reduce((a, b) => a + b, 0);

// Typed totals start 36 days ago. Yesterday is always left out, so the "type a total"
// step fills a real gap; with importing on, so are the seven days in the practice file.
const FIRST_DAY = -36;
const DAYS_WITH_IMPORT = 28;
const DAYS_WITHOUT_IMPORT = 35;

/** Made-up hourly sales for `days` days from `from`. The same dates always give the same numbers. */
export function practiceRecords(from: ISODate, days: number): SalesRecord[] {
  return Array.from({ length: days }, (_, i) => addDays(from, i)).flatMap((date) => {
    const dayOfMonth = Number(date.slice(8));
    const total = DAILY[weekday(date)]! * (0.94 + ((dayOfMonth * 7) % 13) / 100);
    return SHAPE.map((share, k) => ({
      date,
      hour: FIRST_HOUR + k,
      sales: Math.round((total * share * 100) / SHAPE_SUM) / 100,
    }));
  });
}

/**
 * The file to "import" in the tutorial: seven days, ending the day before
 * yesterday. Yesterday is left out so the "type a total" step fills a real gap.
 */
export function practiceFile(today: ISODate = todayLocal()): File {
  const rows = practiceRecords(addDays(today, -8), 7);
  const csv = ['date,hour,sales,order_type', ...rows.map((r) => `${r.date},${r.hour},${r.sales.toFixed(2)},Dine In`)];
  return new File([csv.join('\n') + '\n'], PRACTICE_FILE_NAME, { type: 'text/csv' });
}

/** Start over: the kitchen's own settings, weeks of made-up daily totals, and one saved plan. */
export async function fillPractice(
  storage: AppStorage,
  settings: Settings,
  today: ISODate = todayLocal(),
  withImport = SALES_IMPORT_ENABLED,
): Promise<void> {
  const records = practiceRecords(addDays(today, FIRST_DAY), withImport ? DAYS_WITH_IMPORT : DAYS_WITHOUT_IMPORT);
  const daily = [...groupRecordsByDate(records)].map(([date, g]): DailySales => ({ date, sales: Math.round(g.total), source: 'manual' }));
  await storage.replaceAll({ settings, daily, hourly: [], imports: [], plans: [] });
  await storage.savePlan(
    newWeekPlan(addDays(nextMonday(today), -7), settings, toDailyHistory(daily), new Map(), new Date().toISOString()),
  );
}

let opened: Promise<AppStorage> | null = null;

/** The practice database, freshly filled. */
export async function openPractice(settings: Settings): Promise<AppStorage> {
  opened ??= openIdbStorage(PRACTICE_DB);
  try {
    const storage = await opened;
    await fillPractice(storage, settings);
    return storage;
  } catch (e) {
    opened = null;
    throw e;
  }
}
