import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openIdbStorage } from './idb';
import { BackupError, backupToJson, createBackup, parseBackup, restoreBackup } from './backup';
import { defaultSettings } from '../defaults';
import { cellKey, newWeekPlan } from '../calc/plan';
import { addExtra, setCell, setDaySales } from '../calc/planEdits';
import { amPmSettings } from '../calc/testHelpers';
import { toDailyHistory, toHourlyHistory } from '../calc/history';
import type { SalesRecord } from '../model';

let dbCounter = 0;
const freshStorage = () => openIdbStorage(`test-db-${++dbCounter}`);

const RECORDS: SalesRecord[] = [
  { date: '2026-12-14', hour: 11, sales: 1200.5, orderType: 'Dine In' },
  { date: '2026-12-14', hour: 11, sales: 300, orderType: 'To Go' },
  { date: '2026-12-14', hour: 18, sales: 2500, orderType: 'Dine In' },
  { date: '2026-12-15', hour: 12, sales: 999.99 },
];

describe('settings', () => {
  it('returns defaults until saved', async () => {
    const s = await freshStorage();
    expect(await s.getSettings()).toEqual(defaultSettings());
  });
  it('saves and loads', async () => {
    const s = await freshStorage();
    const settings = { ...defaultSettings(), hourlyRate: 27.5 };
    await s.saveSettings(settings);
    expect(await s.getSettings()).toEqual(settings);
  });
  it('settings saved before the department change are brought up to date', async () => {
    const s = await freshStorage();
    const d = defaultSettings();
    const old = { id: 'restrooms-dish', name: { en: 'Restrooms & dishwashing', es: 'Baños y lavaplatos' }, pctOfSales: 1.3, placeholder: true };
    await s.saveSettings({ ...d, sections: [old] });
    expect((await s.getSettings()).sections.map((x) => x.id)).toEqual(['dishwashing', 'bathrooms', 'noodles']);
  });
});

describe('sales history', () => {
  it('import stores daily totals and hourly rows', async () => {
    const s = await freshStorage();
    const { record, replacedDates } = await s.applyImport('week.csv', RECORDS, '2026-12-20T10:00:00Z');
    expect(replacedDates).toEqual([]);
    expect(record).toMatchObject({ fileName: 'week.csv', dateFrom: '2026-12-14', dateTo: '2026-12-15', rowCount: 4, dayCount: 2 });
    const daily = toDailyHistory(await s.getDailySales());
    expect(daily.get('2026-12-14')).toBe(4000.5);
    expect(daily.get('2026-12-15')).toBe(999.99);
    const hourly = toHourlyHistory(await s.getHourlySales());
    expect(hourly.get('2026-12-14')![11]).toBe(1500.5);
    expect(hourly.get('2026-12-14')![18]).toBe(2500);
  });

  it("re-importing a date replaces that date's records and says which dates", async () => {
    const s = await freshStorage();
    await s.applyImport('a.csv', RECORDS, '2026-12-20T10:00:00Z');
    const again: SalesRecord[] = [
      { date: '2026-12-15', hour: 13, sales: 50 },
      { date: '2026-12-16', hour: 13, sales: 70 },
    ];
    const { replacedDates } = await s.applyImport('b.csv', again, '2026-12-20T11:00:00Z');
    expect(replacedDates).toEqual(['2026-12-15']);
    const daily = toDailyHistory(await s.getDailySales());
    expect(daily.get('2026-12-14')).toBe(4000.5); // untouched
    expect(daily.get('2026-12-15')).toBe(50); // replaced, not added
    const hourly = toHourlyHistory(await s.getHourlySales());
    expect(hourly.get('2026-12-15')![12]).toBe(0); // old hour 12 row is gone
    expect(hourly.get('2026-12-15')![13]).toBe(50);
    const imports = await s.listImports();
    expect(imports.map((i) => i.fileName)).toEqual(['b.csv', 'a.csv']); // newest first
  });

  it('a typed daily total replaces imported data for that date, including hourly rows', async () => {
    const s = await freshStorage();
    await s.applyImport('a.csv', RECORDS, 'now');
    const previous = await s.putManualDaily('2026-12-14', 4100);
    expect(previous).toMatchObject({ source: 'import', sales: 4000.5 });
    const daily = await s.getDailySales();
    expect(daily.find((d) => d.date === '2026-12-14')).toEqual({ date: '2026-12-14', sales: 4100, source: 'manual' });
    expect((await s.getHourlySales()).map((h) => h.date)).toEqual(['2026-12-15']);
  });

  it('deletes a date', async () => {
    const s = await freshStorage();
    await s.applyImport('a.csv', RECORDS, 'now');
    await s.deleteDate('2026-12-14');
    expect((await s.getDailySales()).map((d) => d.date)).toEqual(['2026-12-15']);
    expect((await s.getHourlySales()).map((d) => d.date)).toEqual(['2026-12-15']);
  });
});

describe('plans', () => {
  it('one plan per week start; saving again overwrites', async () => {
    const s = await freshStorage();
    const plan = newWeekPlan('2026-12-21', defaultSettings(), new Map(), new Map(), 'now');
    await s.savePlan(plan);
    await s.savePlan(setDaySales(plan, '2026-12-21', 5000));
    const plans = await s.listPlans();
    expect(plans).toHaveLength(1);
    expect(plans[0]!.days[0]!.salesOverride).toBe(5000);
    expect(await s.getPlan('2026-12-21')).toEqual(plans[0]);
    await s.deletePlan('2026-12-21');
    expect(await s.listPlans()).toEqual([]);
  });
  it('settings and plans saved with AM/PM load as whole days', async () => {
    const s = await freshStorage();
    await s.saveSettings(amPmSettings({ hourlyRate: 27 }));
    expect(await s.getSettings()).toEqual({ ...defaultSettings(), hourlyRate: 27 });
    const old = newWeekPlan('2026-12-21', amPmSettings(), new Map(), new Map(), 'now');
    await s.savePlan(setCell(old, cellKey('wok', '2026-12-21', 'pm'), 5));
    const plan = (await s.getPlan('2026-12-21'))!;
    expect(plan.settingsSnapshot).toEqual(defaultSettings());
    expect(plan.cellOverrides).toEqual({ [cellKey('wok', '2026-12-21', 'day')]: 5 });
    expect(await s.listPlans()).toEqual([plan]);
  });
});

describe('Backup → Restore', () => {
  async function populated() {
    const s = await freshStorage();
    await s.saveSettings({ ...defaultSettings(), hourlyRate: 28, forecastWeeks: 6 });
    await s.applyImport('a.csv', RECORDS, '2026-12-20T10:00:00Z');
    await s.putManualDaily('2026-12-01', 7777.77);
    const daily = toDailyHistory(await s.getDailySales());
    const hourly = toHourlyHistory(await s.getHourlySales());
    let plan = newWeekPlan('2026-12-21', await s.getSettings(), daily, hourly, '2026-12-20T12:00:00Z');
    plan = setDaySales(plan, '2026-12-22', 6000);
    plan = setCell(plan, cellKey('wok', '2026-12-22', 'day'), 5.5);
    plan = addExtra(plan, { id: 'x1', date: '2026-12-23', hours: 4, type: 'training', sectionId: 'wok', note: 'Ana – wok' });
    await s.savePlan(plan);
    return s;
  }

  it('gives back identical data (through a JSON file)', async () => {
    const source = await populated();
    const before = await source.exportAll();
    const json = backupToJson(await createBackup(source, '2026-12-20T13:00:00Z'));

    const target = await freshStorage();
    await target.saveSettings({ ...defaultSettings(), hourlyRate: 1 }); // something to be replaced
    await target.putManualDaily('2020-01-01', 1);
    await restoreBackup(target, parseBackup(json));

    const after = await target.exportAll();
    expect(after).toEqual(before);
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  });

  it('restoring an empty backup clears everything', async () => {
    const source = await freshStorage();
    const json = backupToJson(await createBackup(source, 'now'));
    const target = await populated();
    await restoreBackup(target, parseBackup(json));
    expect(await target.exportAll()).toEqual({ settings: null, daily: [], hourly: [], imports: [], plans: [] });
  });

  it('rejects files that are not backups', () => {
    const problem = (text: string) => {
      try {
        parseBackup(text);
        return 'accepted';
      } catch (e) {
        return (e as BackupError).problem;
      }
    };
    expect(problem('not json')).toBe('notJson');
    expect(problem('{"hello":1}')).toBe('wrongFormat');
    expect(problem('{"format":"dtf-labor-planner-backup","schemaVersion":99,"data":{}}')).toBe('newerVersion');
    expect(problem('{"format":"dtf-labor-planner-backup","schemaVersion":1,"data":{"daily":[]}}')).toBe('damaged');
  });
});
