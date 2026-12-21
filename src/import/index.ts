// DRAFT import module. Public surface used by the rest of the app.
export type { ImportProblem, ParseResult } from './standIn';

/**
 * Read a File chosen by the manager. The spreadsheet library is loaded only
 * here, on demand, so it doesn't slow down opening the app. The file is read
 * entirely in the browser; nothing is uploaded.
 */
export async function parseFile(file: File): Promise<import('./standIn').ParseResult> {
  const [{ parseSalesFile }, data] = await Promise.all([import('./parse'), file.arrayBuffer()]);
  return parseSalesFile(file.name, data);
}
