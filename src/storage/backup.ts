import type { AppData, AppStorage } from './types';

// Backup = all saved data as one JSON file. Restore = load such a file back.
// The file contains the restaurant's sales data: it is saved only where the
// manager chooses (a download), never sent anywhere.

export const BACKUP_FORMAT = 'dtf-labor-planner-backup';
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  data: AppData;
}

export async function createBackup(storage: AppStorage, now: string): Promise<BackupFile> {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now,
    data: await storage.exportAll(),
  };
}

export function backupToJson(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

export function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `labor-planner-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

export type BackupProblem = 'notJson' | 'wrongFormat' | 'newerVersion' | 'damaged';

export class BackupError extends Error {
  constructor(public readonly problem: BackupProblem) {
    super(problem);
  }
}

/** Read and check a backup file's text. Throws BackupError if it isn't a usable backup. */
export function parseBackup(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('notJson');
  }
  if (!isObject(parsed) || parsed.format !== BACKUP_FORMAT) throw new BackupError('wrongFormat');
  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new BackupError('newerVersion');
  }
  const data = parsed.data;
  if (
    !isObject(data) ||
    !(data.settings === null || isObject(data.settings)) ||
    !Array.isArray(data.daily) ||
    !Array.isArray(data.hourly) ||
    !Array.isArray(data.imports) ||
    !Array.isArray(data.plans) ||
    !data.daily.every((d) => isObject(d) && typeof d.date === 'string' && typeof d.sales === 'number') ||
    !data.hourly.every((h) => isObject(h) && typeof h.date === 'string' && Array.isArray(h.rows)) ||
    !data.imports.every((i) => isObject(i) && typeof i.id === 'string') ||
    !data.plans.every((p) => isObject(p) && typeof p.weekStart === 'string' && Array.isArray(p.days))
  ) {
    throw new BackupError('damaged');
  }
  return parsed as unknown as BackupFile;
}

/** Replace everything in storage with the backup's data. */
export async function restoreBackup(storage: AppStorage, backup: BackupFile): Promise<void> {
  await storage.replaceAll(backup.data);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
