import { describe, expect, it } from 'vitest';
import { cellKey, computeWeek, newWeekPlan, refreshSuggestions, settingsDiffer, sumHours } from './plan';
import {
  addExtra,
  removeExtra,
  resetCell,
  resetDay,
  resetWeek,
  setCell,
  setDaySales,
  setDaySplit,
} from './planEdits';
import { defaultSettings } from '../defaults';
import { planWithSales } from './testHelpers';

const SALES = [5000, 6000, 6500, 7000, 8000, 9500, 8000];
const MON = '2026-12-21';
const TUE = '2026-12-22';

describe('rounding and totals add up', () => {
  it('every cell is a multiple of the rounding increment', () => {
    const week = computeWeek(planWithSales(SALES));
    for (const c of week.days.flatMap((d) => d.cells.flat())) {
      expect(Number.isInteger(c.value / 0.25)).toBe(true);
    }
  });

  it('day, section, block and week totals are all sums of the cells shown — even with odd manual values', () => {
    let plan = planWithSales(SALES);
    plan = setCell(plan, cellKey('wok', MON, 'am'), 3.3);
    plan = setCell(plan, cellKey('prep', TUE, 'pm'), 0.1);
    plan = addExtra(plan, { id: 'x1', date: MON, hours: 0.2, type: 'training' });
    const week = computeWeek(plan);
    for (const d of week.days) {
      expect(d.coreHours).toBe(sumHours(d.cells.flat().map((c) => c.value)));
      expect(d.coreHours).toBe(sumHours(d.sectionTotals));
      expect(d.coreHours).toBe(sumHours(d.blockTotals));
    }
    expect(week.coreHours).toBe(sumHours(week.days.map((d) => d.coreHours)));
    expect(week.coreHours).toBe(sumHours(week.sectionTotals));
    expect(week.totalHours).toBe(sumHours([week.coreHours, week.extraHours]));
    expect(week.extraHours).toBe(0.2);
  });

  it('a different rounding increment is respected', () => {
    const settings = { ...defaultSettings(), roundingIncrement: 0.5 };
    const week = computeWeek(planWithSales(SALES, settings));
    for (const c of week.days.flatMap((d) => d.cells.flat())) {
      expect(Number.isInteger(c.value / 0.5)).toBe(true);
    }
  });

  it('a day with no sales gets 0 suggested hours and is listed as missing', () => {
    const plan = newWeekPlan(MON, defaultSettings(), new Map(), new Map(), 'now');
    const week = computeWeek(plan);
    expect(week.coreHours).toBe(0);
    expect(week.missingSalesDays).toHaveLength(7);
    expect(week.meter.status).toBe('nosales');
  });
});

describe('editing is predictable', () => {
  const base = planWithSales(SALES);
  const key = cellKey('dumplings', MON, 'pm');

  it('editing a cell changes only that cell', () => {
    const before = computeWeek(base);
    const after = computeWeek(setCell(base, key, 12));
    const changed: string[] = [];
    after.days.forEach((d, di) =>
      d.cells.forEach((row, si) =>
        row.forEach((c, bi) => {
          if (c.value !== before.days[di]!.cells[si]![bi]!.value) changed.push(cellKey(c.sectionId, c.date, c.blockId));
        }),
      ),
    );
    expect(changed).toEqual([key]);
    const cell = after.days[0]!.cells[2]![1]!; // dumplings is the third section
    expect(cell).toMatchObject({ value: 12, edited: true });
    expect(after.editedCount).toBe(1);
  });

  it('reset one cell', () => {
    const plan = setCell(setCell(base, key, 12), cellKey('wok', MON, 'am'), 1);
    const reset = resetCell(plan, key);
    expect(reset.cellOverrides).toEqual({ [cellKey('wok', MON, 'am')]: 1 });
  });

  it('reset one day keeps other days, sales and extras', () => {
    let plan = setCell(base, key, 12);
    plan = setCell(plan, cellKey('wok', TUE, 'am'), 1);
    plan = setDaySales(plan, MON, 4000);
    plan = addExtra(plan, { id: 'x', date: MON, hours: 2, type: 'extra' });
    const reset = resetDay(plan, MON);
    expect(reset.cellOverrides).toEqual({ [cellKey('wok', TUE, 'am')]: 1 });
    expect(reset.days[0]!.salesOverride).toBe(4000);
    expect(reset.extras).toHaveLength(1);
  });

  it('reset the whole week clears every cell edit only', () => {
    let plan = setCell(base, key, 12);
    plan = setDaySplit(plan, MON, { am: 50, pm: 50 });
    const reset = resetWeek(plan);
    expect(reset.cellOverrides).toEqual({});
    expect(reset.days[0]!.splitOverridePct).toEqual({ am: 50, pm: 50 });
    expect(computeWeek(reset).editedCount).toBe(0);
  });

  it("changing a day's sales recalculates that day's suggested cells but never an edited cell", () => {
    const plan = setCell(base, key, 12);
    const week = computeWeek(setDaySales(plan, MON, 20000));
    const mon = week.days[0]!;
    expect(mon.cells[2]![1]!.value).toBe(12); // edited cell kept
    expect(mon.cells[0]![0]!.value).toBeGreaterThan(computeWeek(plan).days[0]!.cells[0]![0]!.value);
    expect(week.days[1]).toEqual(computeWeek(plan).days[1]); // Tuesday untouched
  });

  it('edits never mutate the original plan', () => {
    const snapshot = structuredClone(base);
    setCell(base, key, 99);
    setDaySales(base, MON, 1);
    setDaySplit(base, MON, { am: 1, pm: 99 });
    addExtra(base, { id: 'y', date: MON, hours: 1, type: 'training' });
    expect(base).toEqual(snapshot);
  });
});

describe('training and extras', () => {
  it('count toward total and the ceiling, not the core', () => {
    let plan = planWithSales(SALES);
    const core = computeWeek(plan).coreHours;
    plan = addExtra(plan, { id: 't1', date: MON, hours: 6, type: 'training', sectionId: 'wok', note: 'new hire' });
    plan = addExtra(plan, { id: 'e1', date: TUE, hours: 4.5, type: 'extra' });
    const week = computeWeek(plan);
    expect(week.coreHours).toBe(core);
    expect(week.extraHours).toBe(10.5);
    expect(week.totalHours).toBe(sumHours([core, 10.5]));
    expect(week.days[0]!.extraHours).toBe(6);
    expect(computeWeek(removeExtra(plan, 't1')).extraHours).toBe(4.5);
  });

  it('adding training eventually turns the meter red', () => {
    let plan = planWithSales(SALES);
    const statuses = new Set<string>();
    for (let i = 0; i < 40; i++) {
      plan = addExtra(plan, { id: `t${i}`, date: MON, hours: 8, type: 'training' });
      statuses.add(computeWeek(plan).meter.status);
    }
    expect([...statuses]).toEqual(['ok', 'close', 'over']);
  });
});

describe('saved plans keep their settings', () => {
  it('a plan keeps the settings it was made with', () => {
    const settings = defaultSettings();
    const plan = planWithSales(SALES, settings);
    const newer = { ...settings, hourlyRate: 30 };
    expect(computeWeek(plan).settings.hourlyRate).toBe(26);
    expect(settingsDiffer(plan, newer)).toBe(true);
    expect(settingsDiffer(plan, settings)).toBe(false);
  });

  it('refreshing applies new settings and history but keeps manual edits', () => {
    const settings = defaultSettings();
    let plan = planWithSales(SALES, settings);
    plan = setCell(plan, cellKey('wok', MON, 'am'), 7);
    plan = setCell(plan, cellKey('boba', MON, 'am'), 2);
    const newer = { ...settings, hourlyRate: 30, sections: settings.sections.filter((s) => s.id !== 'boba') };
    const history = new Map([['2026-12-14', 4321]]);
    const refreshed = refreshSuggestions(plan, newer, history, new Map());
    expect(refreshed.settingsSnapshot.hourlyRate).toBe(30);
    expect(refreshed.days[0]!.forecast.sales).toBe(4321);
    expect(refreshed.days[0]!.salesOverride).toBe(5000); // typed sales kept
    expect(refreshed.cellOverrides).toEqual({ [cellKey('wok', MON, 'am')]: 7 }); // boba is gone
  });
});
