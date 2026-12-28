import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DailySales, HourlyDay, ImportRecord, ISODate, SalesRecord, Settings, WeekPlan } from '../model';
import { defaultSettings } from '../defaults';
import { groupRecordsByDate } from '../calc/history';
import { upgradeSections } from '../calc/departments';
import { toWholeDayPlan, toWholeDaySettings } from '../calc/wholeDay';
import type { AppData, AppStorage, ImportResult } from './types';

// IndexedDB implementation of AppStorage. Data stays in this browser on this device.

export const DEFAULT_DB_NAME = 'dtf-labor-planner';
const DB_VERSION = 1;
const SETTINGS_KEY = 'settings';

interface PlannerDB extends DBSchema {
  settings: { key: string; value: Settings };
  daily: { key: ISODate; value: DailySales };
  hourly: { key: ISODate; value: HourlyDay };
  imports: { key: string; value: ImportRecord };
  plans: { key: ISODate; value: WeekPlan };
}

const STORES = ['settings', 'daily', 'hourly', 'imports', 'plans'] as const;

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Settings saved by an older version may be missing newer fields: fill those from
 * the defaults so the app never reads `undefined`, and update the old section list and AM/PM blocks.
 */
function withDefaults(saved: Settings | undefined): Settings {
  const d = defaultSettings();
  if (!saved) return d;
  return toWholeDaySettings(upgradeSections({ ...d, ...saved }));
}

export async function openIdbStorage(dbName: string = DEFAULT_DB_NAME): Promise<AppStorage> {
  const db: IDBPDatabase<PlannerDB> = await openDB<PlannerDB>(dbName, DB_VERSION, {
    upgrade(db) {
      db.createObjectStore('settings');
      db.createObjectStore('daily', { keyPath: 'date' });
      db.createObjectStore('hourly', { keyPath: 'date' });
      db.createObjectStore('imports', { keyPath: 'id' });
      db.createObjectStore('plans', { keyPath: 'weekStart' });
    },
  });

  return {
    async getSettings() {
      return withDefaults(await db.get('settings', SETTINGS_KEY));
    },
    async saveSettings(settings) {
      await db.put('settings', settings, SETTINGS_KEY);
    },

    getDailySales: () => db.getAll('daily'),
    getHourlySales: () => db.getAll('hourly'),

    async applyImport(fileName: string, records: SalesRecord[], now: string): Promise<ImportResult> {
      const grouped = groupRecordsByDate(records);
      const dates = [...grouped.keys()];
      if (dates.length === 0) throw new Error('Nothing to import');
      const importId = newId();
      const tx = db.transaction(['daily', 'hourly', 'imports'], 'readwrite');
      const daily = tx.objectStore('daily');
      const hourly = tx.objectStore('hourly');
      const replacedDates: ISODate[] = [];
      for (const date of dates) {
        if (await daily.get(date)) replacedDates.push(date);
      }
      for (const [date, g] of grouped) {
        await daily.put({ date, sales: g.total, source: 'import', importId });
        await hourly.put({ date, importId, rows: g.rows });
      }
      const record: ImportRecord = {
        id: importId,
        fileName,
        importedAt: now,
        dateFrom: dates[0]!,
        dateTo: dates[dates.length - 1]!,
        rowCount: records.length,
        dayCount: dates.length,
        replacedDates,
      };
      await tx.objectStore('imports').put(record);
      await tx.done;
      return { record, replacedDates };
    },

    async putManualDaily(date, sales) {
      const tx = db.transaction(['daily', 'hourly'], 'readwrite');
      const previous = await tx.objectStore('daily').get(date);
      await tx.objectStore('hourly').delete(date);
      await tx.objectStore('daily').put({ date, sales, source: 'manual' });
      await tx.done;
      return previous;
    },

    async deleteDate(date) {
      const tx = db.transaction(['daily', 'hourly'], 'readwrite');
      await tx.objectStore('daily').delete(date);
      await tx.objectStore('hourly').delete(date);
      await tx.done;
    },

    async listImports() {
      const all = await db.getAll('imports');
      return all.sort((a, b) => b.importedAt.localeCompare(a.importedAt));
    },

    async listPlans() {
      const all = await db.getAll('plans');
      return all.map(toWholeDayPlan).sort((a, b) => b.weekStart.localeCompare(a.weekStart));
    },
    async getPlan(weekStart) {
      const plan = await db.get('plans', weekStart);
      return plan && toWholeDayPlan(plan);
    },
    async savePlan(plan) {
      await db.put('plans', plan);
    },
    async deletePlan(weekStart) {
      await db.delete('plans', weekStart);
    },

    async exportAll(): Promise<AppData> {
      const tx = db.transaction([...STORES], 'readonly');
      const [settings, daily, hourly, imports, plans] = await Promise.all([
        tx.objectStore('settings').get(SETTINGS_KEY),
        tx.objectStore('daily').getAll(),
        tx.objectStore('hourly').getAll(),
        tx.objectStore('imports').getAll(),
        tx.objectStore('plans').getAll(),
      ]);
      await tx.done;
      return { settings: settings ?? null, daily, hourly, imports, plans };
    },

    async replaceAll(data: AppData) {
      const tx = db.transaction([...STORES], 'readwrite');
      await Promise.all(STORES.map((s) => tx.objectStore(s).clear()));
      if (data.settings) await tx.objectStore('settings').put(data.settings, SETTINGS_KEY);
      for (const d of data.daily) await tx.objectStore('daily').put(d);
      for (const h of data.hourly) await tx.objectStore('hourly').put(h);
      for (const i of data.imports) await tx.objectStore('imports').put(i);
      for (const p of data.plans) await tx.objectStore('plans').put(p);
      await tx.done;
    },
  };
}
