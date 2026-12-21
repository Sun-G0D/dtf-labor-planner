import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { utils, write } from 'xlsx';
import { parseSalesFile } from './parse';
import { normalizeHeader, rowsToRecords } from './standIn';
import { groupRecordsByDate } from '../calc/history';

const SAMPLES = join(process.cwd(), 'samples', 'stand-in');
const load = (name: string) => new Uint8Array(readFileSync(join(SAMPLES, name)));
const text = (s: string) => new TextEncoder().encode(s);

const SMALL = [
  { date: '2026-12-14', hour: 11, sales: 1200.5, orderType: 'Dine In' },
  { date: '2026-12-14', hour: 11, sales: 300, orderType: 'To Go' },
  { date: '2026-12-14', hour: 18, sales: 2500, orderType: 'Dine In' },
  { date: '2026-12-15', hour: 12, sales: 999.99, orderType: 'To Go' },
];

describe('stand-in CSV import', () => {
  it('reads the small sample', () => {
    const r = parseSalesFile('small.csv', load('small.csv'));
    expect(r).toEqual({ ok: true, records: SMALL, sheetName: 'Sheet1' });
  });

  it('reads the four-week sample: 28 days × 11 hours × 2 order types', () => {
    const r = parseSalesFile('four-weeks.csv', load('four-weeks.csv'));
    if (!r.ok) throw new Error(JSON.stringify(r.problems));
    expect(r.records).toHaveLength(28 * 11 * 2);
    const days = groupRecordsByDate(r.records);
    expect([...days.keys()][0]).toBe('2026-11-23');
    expect([...days.keys()].at(-1)).toBe('2026-12-20');
  });

  it('keeps dates as text (no time-zone shift) and accepts any column order and header case', () => {
    const csv = 'Sales,ORDER TYPE,Hour,Date\n"$1,234.50",To Go,9,2026-03-08\n';
    const r = parseSalesFile('x.csv', text(csv));
    expect(r).toMatchObject({ ok: true, records: [{ date: '2026-03-08', hour: 9, sales: 1234.5, orderType: 'To Go' }] });
  });

  it('order_type is optional', () => {
    const r = parseSalesFile('x.csv', text('date,hour,sales\n2026-12-14,11,10\n'));
    expect(r).toMatchObject({ ok: true, records: [{ date: '2026-12-14', hour: 11, sales: 10 }] });
    if (r.ok) expect(r.records[0]).not.toHaveProperty('orderType');
  });

  it('skips blank rows', () => {
    const r = parseSalesFile('x.csv', text('date,hour,sales\n2026-12-14,11,10\n,,\n\n2026-12-14,12,5\n'));
    expect(r.ok && r.records.length).toBe(2);
  });

  it('rejects the whole file and lists every bad row (with spreadsheet row numbers)', () => {
    const r = parseSalesFile('bad-rows.csv', load('bad-rows.csv'));
    expect(r).toEqual({
      ok: false,
      problems: [
        { kind: 'badDate', row: 3, value: '12/14/2026' },
        { kind: 'badHour', row: 4, value: '24' },
        { kind: 'badSales', row: 5, value: 'abc' },
      ],
    });
  });

  it('reports missing columns', () => {
    expect(parseSalesFile('missing-column.csv', load('missing-column.csv'))).toEqual({
      ok: false,
      problems: [{ kind: 'missingColumns', columns: ['hour'] }],
    });
  });

  it('reports an empty file', () => {
    expect(parseSalesFile('x.csv', text('date,hour,sales\n'))).toEqual({ ok: false, problems: [{ kind: 'empty' }] });
    expect(parseSalesFile('x.csv', text(''))).toMatchObject({ ok: false });
  });

  it('rejects impossible dates and fractional hours', () => {
    const r = parseSalesFile('x.csv', text('date,hour,sales\n2026-02-30,11,10\n2026-02-27,11.5,10\n'));
    expect(r).toEqual({
      ok: false,
      problems: [
        { kind: 'badDate', row: 2, value: '2026-02-30' },
        { kind: 'badHour', row: 3, value: '11.5' },
      ],
    });
  });
});

describe('stand-in .xlsx import', () => {
  it('reads the small sample, skipping a first sheet without sales columns, with real Excel date cells', () => {
    const r = parseSalesFile('small.xlsx', load('small.xlsx'));
    expect(r).toEqual({ ok: true, records: SMALL, sheetName: 'Sales by hour' });
  });

  it('CSV and xlsx versions of the four-week sample give identical records', () => {
    const csv = parseSalesFile('four-weeks.csv', load('four-weeks.csv'));
    const xlsx = parseSalesFile('four-weeks.xlsx', load('four-weeks.xlsx'));
    expect(csv.ok && xlsx.ok).toBe(true);
    if (csv.ok && xlsx.ok) expect(xlsx.records).toEqual(csv.records);
  });

  it('accepts dates typed as text in Excel too', () => {
    const wb = utils.book_new();
    utils.book_append_sheet(wb, utils.aoa_to_sheet([['date', 'hour', 'sales'], ['2026-12-14', 11, 10]]), 'S');
    const data = write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    expect(parseSalesFile('t.xlsx', data)).toMatchObject({ ok: true, records: [{ date: '2026-12-14', hour: 11, sales: 10 }] });
  });

  it('a file that is not a spreadsheet is reported as unreadable or missing columns, never imported', () => {
    const r = parseSalesFile('junk.xlsx', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]));
    expect(r.ok).toBe(false);
  });
});

describe('helpers', () => {
  it('normalizes headers', () => {
    expect(normalizeHeader(' Order Type ')).toBe('order_type');
    expect(normalizeHeader('ORDER-TYPE')).toBe('order_type');
  });
  it('rowsToRecords with no rows is empty', () => {
    expect(rowsToRecords([])).toEqual({ ok: false, problems: [{ kind: 'empty' }] });
  });
});
