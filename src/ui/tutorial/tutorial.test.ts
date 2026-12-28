import 'fake-indexeddb/auto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addDays, nextMonday } from '../../calc/dates';
import { toDailyHistory, toHourlyHistory } from '../../calc/history';
import { computeWeek, newWeekPlan } from '../../calc/plan';
import { resetCell, setDaySales } from '../../calc/planEdits';
import { defaultSettings } from '../../defaults';
import { en, type MessageKey } from '../../i18n/en';
import { es } from '../../i18n/es';
import { parseSalesFile } from '../../import/parse';
import { openIdbStorage } from '../../storage';
import { placeCard, visiblePart } from './placement';
import { fillPractice, practiceFile } from './practice';
import { ALL_STEPS, CHAPTERS, STEPS, stepIndex, type TourData } from './steps';
import { SALES_IMPORT_ENABLED } from '../../features';

const keys = Object.keys(en) as MessageKey[];
const TODAY = '2026-12-27';

describe('tutorial steps', () => {
  it('every step has text and every text has a step', () => {
    const withText = keys.filter((k) => /^tour\.step\.\w+\.title$/.test(k)).map((k) => k.split('.')[2]);
    expect(ALL_STEPS.map((s) => s.id).sort()).toEqual(withText.sort());
    for (const s of ALL_STEPS) {
      expect(keys, s.id).toContain(`tour.step.${s.id}.body`);
      expect(keys.includes(`tour.step.${s.id}.task` as MessageKey), `${s.id} task`).toBe(s.task !== undefined);
    }
  });

  it('does not mention importing or AM/PM while the app has neither', () => {
    expect(STEPS.some((s) => s.importOnly)).toBe(SALES_IMPORT_ENABLED);
    if (SALES_IMPORT_ENABLED) return;
    const shown = keys.filter((k) => k.startsWith('tour.end.') || STEPS.some((s) => k.startsWith(`tour.step.${s.id}.`)));
    for (const k of shown) {
      expect(en[k], k).not.toMatch(/\b(import\w*|hourly sales|AM|PM)\b/);
      expect(es[k], k).not.toMatch(/\b(import(a|as|ar|arlo|aste|ado)|por hora pasadas|AM|PM)\b/);
    }
  });

  it('chapters are in order and none is empty', () => {
    const order = STEPS.map((s) => CHAPTERS.indexOf(s.chapter));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(CHAPTERS.length);
  });

  it('every step points at something marked on a real screen', () => {
    const ui = join(import.meta.dirname, '..');
    const source = readdirSync(ui, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx') && !f.startsWith('tutorial'))
      .map((f) => readFileSync(join(ui, f), 'utf8'))
      .join('\n');
    for (const s of ALL_STEPS) expect(source, s.id).toMatch(new RegExp(`data-tour=("${s.target}"|\\{[^}]*'${s.target}')`));
  });

  it('labels quoted as [[key]] exist, and are the same in both languages', () => {
    const quoted = (s: string) => [...s.matchAll(/\[\[([^\]]*)\]\]/g)].map((m) => m[1]!).sort();
    for (const k of keys) {
      for (const q of quoted(en[k])) expect(keys, `${k} → ${q}`).toContain(q);
      expect(quoted(es[k]), k).toEqual(quoted(en[k]));
    }
  });
});

describe('practice data', () => {
  let n = 0;
  async function filled(today = TODAY, withImport?: boolean) {
    const storage = await openIdbStorage(`practice-test-${++n}`);
    await fillPractice(storage, defaultSettings(), today, withImport);
    return storage;
  }
  const tourData = async (s: Awaited<ReturnType<typeof filled>>): Promise<TourData> => {
    const daily = await s.getDailySales();
    const hourly = await s.getHourlySales();
    const settings = await s.getSettings();
    const plan = newWeekPlan(nextMonday(TODAY), settings, toDailyHistory(daily), toHourlyHistory(hourly), 'now');
    return { plan, planSaved: false, settings, daily, imports: await s.listImports() };
  };

  it('gives every day of the coming week a forecast and hours, whatever day it is today', async () => {
    for (let i = 0; i < 7; i++) {
      const today = addDays(TODAY, i);
      const s = await filled(today);
      const plan = newWeekPlan(
        nextMonday(today),
        defaultSettings(),
        toDailyHistory(await s.getDailySales()),
        toHourlyHistory(await s.getHourlySales()),
        'now',
      );
      const week = computeWeek(plan);
      expect(week.missingSalesDays, today).toEqual([]);
      expect(week.meter.status, today).toBe('ok');
      expect((await s.listPlans()).map((p) => p.weekStart)).toEqual([addDays(nextMonday(today), -7)]);
    }
  });

  it('the practice file imports cleanly, adds new dates, and leaves yesterday to type in', async () => {
    const s = await filled(TODAY, true);
    const file = practiceFile(TODAY);
    const parsed = parseSalesFile(file.name, await file.arrayBuffer());
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.problems));
    const { record, replacedDates } = await s.applyImport(file.name, parsed.records, 'now');
    expect(record.dayCount).toBe(7);
    expect(replacedDates).toEqual([]);
    const dates = (await s.getDailySales()).map((d) => d.date);
    expect(dates).toContain(addDays(TODAY, -2));
    expect(dates).not.toContain(addDays(TODAY, -1));
  });

  it('typed totals run up to the day before yesterday when there is no import step', async () => {
    const dates = (await (await filled(TODAY, false)).getDailySales()).map((d) => d.date);
    expect(dates).toHaveLength(35);
    expect(dates.at(-1)).toBe(addDays(TODAY, -2));
  });

  it('starting again clears what was done last time', async () => {
    const s = await filled();
    await s.putManualDaily(addDays(TODAY, -1), 1);
    await fillPractice(s, defaultSettings(), TODAY);
    expect((await s.getDailySales()).some((d) => d.date === addDays(TODAY, -1))).toBe(false);
  });

  it('tasks notice when they are done', async () => {
    const start = await tourData(await filled());
    const check = (id: Parameters<typeof stepIndex>[0], now: TourData, from = start) => {
      const { task } = STEPS[stepIndex(id)]!;
      return typeof task === 'function' && task(now, from);
    };
    expect(check('sales', start)).toBe(false);
    expect(check('sales', { ...start, plan: setDaySales(start.plan, start.plan.days[2]!.date, 9000) })).toBe(true);

    // The reset step prepares an edited cell when there is none.
    const prepared = STEPS[stepIndex('reset')]!.before!(start.plan);
    const [key] = Object.keys(prepared.cellOverrides);
    expect(check('edit', { ...start, plan: prepared })).toBe(true);
    const resetStart = { ...start, plan: prepared };
    expect(check('reset', resetStart, resetStart)).toBe(false);
    expect(check('reset', { ...start, plan: resetCell(prepared, key!) }, resetStart)).toBe(true);
  });
});

describe('card placement', () => {
  const phone = { width: 375, height: 700 };
  const desktop = { width: 1280, height: 800 };
  const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

  it('phone: at the bottom for things near the top, at the top for things at the bottom', () => {
    const card = { width: 359, height: 260 };
    expect(placeCard(box(10, 100, 365, 300), card, phone)).toEqual({ left: 8, top: 432 });
    expect(placeCard(box(0, 600, 375, 700), card, phone)).toEqual({ left: 8, top: 8 });
  });
  it('keeps the meter visible when asked', () => {
    expect(placeCard(box(10, 100, 365, 200), { width: 359, height: 260 }, phone, 110).top).toBe(322);
  });
  it('desktop: below, else above, and always on screen', () => {
    const card = { width: 400, height: 250 };
    expect(placeCard(box(1200, 100, 1270, 140), card, desktop)).toEqual({ left: 872, top: 154 });
    expect(placeCard(box(20, 700, 300, 790), card, desktop)).toEqual({ left: 20, top: 436 });
    expect(placeCard(box(20, 100, 1200, 200), card, desktop)).toEqual({ left: 800, top: 214 });
    expect(placeCard(box(0, 100, 1280, 790), card, desktop)).toEqual({ left: 872, top: 542 });
  });
  it('a target scrolled off screen has no lit part', () => {
    expect(visiblePart(box(0, -300, 100, -100), phone)).toBeNull();
  });
});
