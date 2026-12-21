// Generates FAKE stand-in sales files in samples/stand-in/ for testing the draft import.
// These are made-up numbers, not real sales. Run: npm run samples
//
// Deterministic (seeded), so re-running produces identical files.

import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as XLSX from 'xlsx';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'samples', 'stand-in');
mkdirSync(OUT, { recursive: true });

// Seeded random numbers (mulberry32) so files are the same every time.
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (date, n) => iso(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000);
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
const excelSerial = (date) => (Date.parse(`${date}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;

// Fake daily sales by weekday (0 = Sunday) and an hourly shape for 11:00–21:00.
const DAILY = [9500, 6000, 5800, 6200, 6800, 9000, 10500];
const HOURS = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
const SHAPE_WEEKDAY = [6, 10, 9, 6, 4, 4, 7, 12, 13, 9, 5];
const SHAPE_WEEKEND = [9, 13, 12, 9, 7, 6, 8, 11, 11, 8, 4];

function makeRows(startDate, days, seed, bump = 1) {
  const r = rng(seed);
  const rows = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(startDate, i);
    const wd = weekday(date);
    const total = DAILY[wd] * (0.9 + r() * 0.2) * bump;
    const shape = wd === 0 || wd === 6 ? SHAPE_WEEKEND : SHAPE_WEEKDAY;
    const sum = shape.reduce((a, b) => a + b, 0);
    HOURS.forEach((hour, k) => {
      const hourTotal = (total * shape[k]) / sum;
      const toGo = Math.round(hourTotal * (0.2 + r() * 0.1) * 100) / 100;
      const dineIn = Math.round((hourTotal - toGo) * 100) / 100;
      rows.push({ date, hour, sales: dineIn, order_type: 'Dine In' });
      rows.push({ date, hour, sales: toGo, order_type: 'To Go' });
    });
  }
  return rows;
}

function toCsv(rows) {
  return ['date,hour,sales,order_type', ...rows.map((x) => `${x.date},${x.hour},${x.sales.toFixed(2)},${x.order_type}`)].join('\n') + '\n';
}

function toXlsx(rows, file) {
  const wb = XLSX.utils.book_new();
  // First sheet has no sales columns, like a summary page in a multi-sheet export.
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['FAKE stand-in data for testing'], ['Not real sales']]), 'Notes');
  const ws = XLSX.utils.aoa_to_sheet([['Date', 'Hour', 'Sales', 'Order Type']]);
  rows.forEach((x, i) => {
    const r = i + 2;
    ws[`A${r}`] = { t: 'n', v: excelSerial(x.date), z: 'yyyy-mm-dd' }; // a real Excel date cell
    ws[`B${r}`] = { t: 'n', v: x.hour };
    ws[`C${r}`] = { t: 'n', v: x.sales, z: '#,##0.00' };
    ws[`D${r}`] = { t: 's', v: x.order_type };
  });
  ws['!ref'] = `A1:D${rows.length + 1}`;
  XLSX.utils.book_append_sheet(wb, ws, 'Sales by hour');
  writeFileSync(join(OUT, file), XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}

// Four full weeks, Mon Nov 23 – Sun Dec 20, 2026: enough to forecast the week of Dec 21.
const fourWeeks = makeRows('2026-11-23', 28, 42);
writeFileSync(join(OUT, 'four-weeks.csv'), toCsv(fourWeeks));
toXlsx(fourWeeks, 'four-weeks.xlsx');

// The last week again with slightly different numbers: importing it shows "replaced dates".
writeFileSync(join(OUT, 'last-week-corrected.csv'), toCsv(makeRows('2026-12-14', 7, 7, 1.05)));

// Tiny files for the unit tests.
const small = [
  { date: '2026-12-14', hour: 11, sales: 1200.5, order_type: 'Dine In' },
  { date: '2026-12-14', hour: 11, sales: 300, order_type: 'To Go' },
  { date: '2026-12-14', hour: 18, sales: 2500, order_type: 'Dine In' },
  { date: '2026-12-15', hour: 12, sales: 999.99, order_type: 'To Go' },
];
writeFileSync(join(OUT, 'small.csv'), toCsv(small));
toXlsx(small, 'small.xlsx');

writeFileSync(
  join(OUT, 'bad-rows.csv'),
  ['date,hour,sales,order_type', '2026-12-14,11,100.00,Dine In', '12/14/2026,11,50,To Go', '2026-12-14,24,50,To Go', '2026-12-14,12,abc,Dine In', ''].join('\n'),
);
writeFileSync(join(OUT, 'missing-column.csv'), ['date,sales', '2026-12-14,100'].join('\n') + '\n');

console.log(`Wrote stand-in samples to ${OUT}`);
