// DRAFT: reads a sales file (CSV or Excel) into normalized SalesRecords.
// This is the only module that knows about file formats. See standIn.ts for
// the stand-in column layout, and README.md for what to do when the real
// Toast export arrives.

import { read, utils, type WorkBook } from 'xlsx';
import { missingColumns, rowsToRecords, type ParseResult } from './standIn';

type Cell = string | number | boolean | Date | null;

function sheetRows(wb: WorkBook, name: string): Cell[][] {
  const ws = wb.Sheets[name];
  if (!ws) return [];
  // raw: keep numbers as numbers (Excel dates stay as serial numbers; standIn converts them).
  return utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: null, blankrows: false });
}

/**
 * Parse a CSV or .xlsx file. The Toast export has several sheets, so this
 * uses the first sheet whose header row has the required columns.
 */
export function parseSalesFile(fileName: string, data: ArrayBuffer | Uint8Array): ParseResult {
  let wb: WorkBook;
  try {
    const isCsv = /\.(csv|txt)$/i.test(fileName);
    // For CSV, `raw: true` keeps text as text, so "2026-12-14" isn't turned into a date number.
    wb = read(data, { type: 'array', raw: isCsv, dense: true });
  } catch {
    return { ok: false, problems: [{ kind: 'unreadable' }] };
  }
  if (wb.SheetNames.length === 0) return { ok: false, problems: [{ kind: 'unreadable' }] };

  for (const name of wb.SheetNames) {
    const rows = sheetRows(wb, name);
    if (rows[0] && missingColumns(rows[0]).length === 0) {
      const result = rowsToRecords(rows);
      return result.ok ? { ...result, sheetName: name } : result;
    }
  }
  // No sheet had the right headers: report against the first sheet.
  return rowsToRecords(sheetRows(wb, wb.SheetNames[0]!));
}
