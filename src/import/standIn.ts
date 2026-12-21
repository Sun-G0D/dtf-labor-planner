// DRAFT IMPORT FORMAT — stand-in until we have a real Toast export.
//
// Columns (first row = headers, any order, case-insensitive):
//   date        YYYY-MM-DD text, or a real Excel date cell
//   hour        0–23 (hour the sales happened in)
//   sales       total sales for that hour (dine-in + to-go)
//   order_type  optional, e.g. "Dine In" / "To Go"
//
// When the real Toast export arrives, change ONLY the files in src/import/.
// The rest of the app uses only the normalized SalesRecord.

import type { SalesRecord } from '../model';
import { isValidISODate } from '../calc/dates';

export type ImportProblem =
  | { kind: 'unreadable' }
  | { kind: 'empty' }
  | { kind: 'missingColumns'; columns: string[] }
  | { kind: 'badDate' | 'badHour' | 'badSales'; row: number; value: string };

export type ParseResult =
  | { ok: true; records: SalesRecord[]; sheetName?: string }
  | { ok: false; problems: ImportProblem[] };

export const REQUIRED_COLUMNS = ['date', 'hour', 'sales'] as const;
export const OPTIONAL_COLUMNS = ['order_type'] as const;

type Cell = string | number | boolean | Date | null | undefined;

/** "Order Type" / "order-type" / " ORDER_TYPE " → "order_type" */
export function normalizeHeader(h: Cell): string {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

/** Do these headers include every required column? Returns the missing ones. */
export function missingColumns(headers: readonly Cell[]): string[] {
  const have = new Set(headers.map(normalizeHeader));
  return REQUIRED_COLUMNS.filter((c) => !have.has(c));
}

/** Excel stores dates as days since 1899-12-30. Convert without any time zone. */
function excelSerialToISO(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 1 || serial > 2958465) return null;
  const ms = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function readDate(v: Cell): string | null {
  if (typeof v === 'number') return excelSerialToISO(v);
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  const s = String(v ?? '').trim();
  return isValidISODate(s) ? s : null;
}

function readHour(v: Cell): number | null {
  const n = typeof v === 'number' ? v : /^\s*\d{1,2}\s*$/.test(String(v ?? '')) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : null;
}

function readMoney(v: Cell): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v ?? '').trim().replace(/[$,\s]/g, '');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  return Number(s);
}

const show = (v: Cell) => (v instanceof Date ? v.toISOString() : String(v ?? ''));

/**
 * Turn rows (first row = headers) into normalized records. All-or-nothing: if
 * any row has a problem, no records are returned, only the list of problems,
 * so a bad file can never be half-imported. Row numbers match the spreadsheet
 * (header = row 1).
 */
export function rowsToRecords(rows: readonly (readonly Cell[])[]): ParseResult {
  const [header, ...body] = rows;
  if (!header) return { ok: false, problems: [{ kind: 'empty' }] };
  const missing = missingColumns(header);
  if (missing.length) return { ok: false, problems: [{ kind: 'missingColumns', columns: missing }] };

  const col = new Map(header.map((h, i) => [normalizeHeader(h), i]));
  const iDate = col.get('date')!;
  const iHour = col.get('hour')!;
  const iSales = col.get('sales')!;
  const iType = col.get('order_type');

  const records: SalesRecord[] = [];
  const problems: ImportProblem[] = [];
  body.forEach((row, idx) => {
    const rowNum = idx + 2;
    if (row.every((c) => c === null || c === undefined || String(c).trim() === '')) return; // blank row

    const date = readDate(row[iDate]);
    if (date === null) problems.push({ kind: 'badDate', row: rowNum, value: show(row[iDate]) });

    const hour = readHour(row[iHour]);
    if (hour === null) problems.push({ kind: 'badHour', row: rowNum, value: show(row[iHour]) });

    // NOTE: `sales` — we have not yet confirmed whether this should be Toast's
    // NET or GROSS sales figure (whichever matches the kitchen manager's
    // spreadsheet). Confirm when the real export arrives.
    const sales = readMoney(row[iSales]);
    if (sales === null) problems.push({ kind: 'badSales', row: rowNum, value: show(row[iSales]) });

    if (date !== null && hour !== null && sales !== null) {
      const orderType = iType === undefined ? '' : String(row[iType] ?? '').trim();
      records.push({ date, hour, sales, ...(orderType ? { orderType } : {}) });
    }
  });

  if (problems.length) return { ok: false, problems };
  if (records.length === 0) return { ok: false, problems: [{ kind: 'empty' }] };
  return { ok: true, records };
}
