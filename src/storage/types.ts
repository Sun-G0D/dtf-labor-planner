import type { DailySales, HourlyDay, ImportRecord, ISODate, SalesRecord, Settings, WeekPlan } from '../model';

/** Everything the app stores, in one object. This is also the content of a backup file. */
export interface AppData {
  /** null if the manager never saved settings (defaults are used). */
  settings: Settings | null;
  daily: DailySales[];
  hourly: HourlyDay[];
  imports: ImportRecord[];
  plans: WeekPlan[];
}

export interface ImportResult {
  record: ImportRecord;
  /** Dates that already had sales stored and were replaced by this import. */
  replacedDates: ISODate[];
}

/**
 * The only way the app reads or writes saved data.
 *
 * Version 1 keeps everything in this browser's IndexedDB (see idb.ts). A shared
 * backend later only needs another implementation of this interface.
 */
export interface AppStorage {
  /** Saved settings, or the defaults if none were saved. */
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;

  getDailySales(): Promise<DailySales[]>;
  getHourlySales(): Promise<HourlyDay[]>;

  /**
   * Save an import. For every date in `records`, any sales already stored for
   * that date (imported or typed) are replaced. All or nothing.
   */
  applyImport(fileName: string, records: SalesRecord[], now: string): Promise<ImportResult>;

  /**
   * Save a typed daily total. Replaces whatever was stored for that date,
   * including imported hourly rows. Returns what it replaced, if anything.
   */
  putManualDaily(date: ISODate, sales: number): Promise<DailySales | undefined>;

  /** Remove all sales (daily and hourly) for a date. */
  deleteDate(date: ISODate): Promise<void>;

  listImports(): Promise<ImportRecord[]>;

  listPlans(): Promise<WeekPlan[]>;
  getPlan(weekStart: ISODate): Promise<WeekPlan | undefined>;
  savePlan(plan: WeekPlan): Promise<void>;
  deletePlan(weekStart: ISODate): Promise<void>;

  /** Everything, for Backup. */
  exportAll(): Promise<AppData>;
  /** Replace everything with `data`, for Restore. All or nothing. */
  replaceAll(data: AppData): Promise<void>;
}
