import { useState } from 'react';
import { parseFile, type ImportProblem } from '../../import';
import { useI18n, type MessageKey } from '../../i18n';
import { useAppData } from '../AppData';

const MAX_PROBLEMS_SHOWN = 10;

type Result =
  | { kind: 'working'; file: string }
  | { kind: 'success'; file: string; days: number; from: string; to: string; replaced: string[] }
  | { kind: 'failed'; file: string; problems: ImportProblem[] }
  | { kind: 'error'; message: string };

/** Pick a CSV/xlsx file; it's read in the browser and saved only on this device. */
export function ImportPanel() {
  const i18n = useI18n();
  const { t, fmt } = i18n;
  const { storage, reloadSales } = useAppData();
  const [result, setResult] = useState<Result | null>(null);

  async function handle(file: File) {
    setResult({ kind: 'working', file: file.name });
    try {
      const parsed = await parseFile(file);
      if (!parsed.ok) {
        setResult({ kind: 'failed', file: file.name, problems: parsed.problems });
        return;
      }
      const { record, replacedDates } = await storage.applyImport(file.name, parsed.records, new Date().toISOString());
      await reloadSales();
      setResult({
        kind: 'success',
        file: file.name,
        days: record.dayCount,
        from: record.dateFrom,
        to: record.dateTo,
        replaced: replacedDates,
      });
    } catch (e) {
      setResult({ kind: 'error', message: String(e) });
    }
  }

  const problemText = (p: ImportProblem): string => {
    switch (p.kind) {
      case 'unreadable':
      case 'empty':
        return t(`import.problem.${p.kind}` as MessageKey);
      case 'missingColumns':
        return t('import.problem.missingColumns', { columns: p.columns.join(', ') });
      default:
        return t(`import.problem.${p.kind}` as MessageKey, { row: p.row, value: p.value });
    }
  };

  return (
    <section className="card" data-tour="import" aria-labelledby="import-title">
      <h2 id="import-title">{t('history.import.title')}</h2>
      <p className="muted">{t('history.import.help')}</p>
      <label className="btn btn-primary file-btn">
        {t('history.import.choose')}
        <input
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          data-testid="import-file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handle(f);
          }}
        />
      </label>

      <div className="import-result" role="status" aria-live="polite">
        {result?.kind === 'working' && <p>{t('history.import.working', { file: result.file })}</p>}
        {result?.kind === 'success' && (
          <div className="notice notice-ok">
            <p>
              <strong>
                {t('history.import.success', {
                  days: result.days,
                  from: fmt.dateMedium(result.from),
                  to: fmt.dateMedium(result.to),
                  file: result.file,
                })}
              </strong>{' '}
              {result.replaced.length > 0
                ? t('history.import.replaced', { dates: result.replaced.map(fmt.dateShort).join(', ') })
                : t('history.import.noneReplaced')}
            </p>
          </div>
        )}
        {result?.kind === 'failed' && (
          <div className="notice notice-warn">
            <div>
              <p>
                <strong>{t('history.import.failed', { file: result.file })}</strong>
              </p>
              <ul className="import-problems">
                {result.problems.slice(0, MAX_PROBLEMS_SHOWN).map((p, i) => (
                  <li key={i}>{problemText(p)}</li>
                ))}
              </ul>
              {result.problems.length > MAX_PROBLEMS_SHOWN && (
                <p>{t('history.import.moreProblems', { count: result.problems.length - MAX_PROBLEMS_SHOWN })}</p>
              )}
            </div>
          </div>
        )}
        {result?.kind === 'error' && <p className="field-error">{t('common.error', { message: result.message })}</p>}
      </div>
    </section>
  );
}
