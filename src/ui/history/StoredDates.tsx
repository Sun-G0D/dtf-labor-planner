import { useMemo } from 'react';
import { SALES_IMPORT_ENABLED } from '../../features';
import { useI18n } from '../../i18n';
import { useAppData } from '../AppData';
import { useConfirm } from '../common/Confirm';
import type { DailySales } from '../../model';

/** Which dates have sales stored, grouped by month (newest first). */
export function StoredDates() {
  const { t, fmt, tPlural } = useI18n();
  const { storage, daily, hourly, reloadSales } = useAppData();
  const confirm = useConfirm();
  const hourlyDates = useMemo(() => new Set(hourly.map((h) => h.date)), [hourly]);
  const months = useMemo(() => {
    const byMonth = new Map<string, DailySales[]>();
    for (const d of [...daily].sort((a, b) => b.date.localeCompare(a.date))) {
      const m = d.date.slice(0, 7);
      if (!byMonth.has(m)) byMonth.set(m, []);
      byMonth.get(m)!.push(d);
    }
    return [...byMonth.entries()];
  }, [daily]);

  return (
    <section className="card" data-tour="stored" aria-labelledby="stored-title">
      <h2 id="stored-title">{t('history.stored.title')}</h2>
      {daily.length === 0 ? (
        <p className="muted">{t('history.stored.empty')}</p>
      ) : (
        <>
          <p className="muted">{tPlural('history.stored.count', daily.length)}</p>
          {months.map(([month, days], i) => (
            <details key={month} className="month" open={i === 0}>
              <summary>
                {fmt.monthYear(`${month}-01`)} · {tPlural('history.stored.count', days.length)}
              </summary>
              <ul className="stored-list">
                {days.map((d) => (
                  <li key={d.date}>
                    <span className="stored-date">{fmt.dayShort(d.date)}</span>
                    <span className="stored-amount">{fmt.money(d.sales)}</span>
                    <span className="badge">
                      {t(d.source === 'import' ? 'history.stored.source.import' : 'history.stored.source.manual')}
                    </span>
                    {SALES_IMPORT_ENABLED && hourlyDates.has(d.date) && <span className="badge badge-hourly">{t('history.stored.hourly')}</span>}
                    <button
                      type="button"
                      className="btn btn-small btn-danger-outline"
                      aria-label={t('history.stored.delete', { date: fmt.dateMedium(d.date) })}
                      onClick={async () => {
                        const ok = await confirm({
                          message: t('history.stored.delete.confirm', { date: fmt.dateMedium(d.date) }),
                          confirmLabel: t('common.delete'),
                          danger: true,
                        });
                        if (!ok) return;
                        await storage.deleteDate(d.date);
                        await reloadSales();
                      }}
                    >
                      {t('common.delete')}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </>
      )}
    </section>
  );
}
