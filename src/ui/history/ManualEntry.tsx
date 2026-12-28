import { useState } from 'react';
import { addDays, isValidISODate, todayLocal } from '../../calc/dates';
import { SALES_IMPORT_ENABLED } from '../../features';
import { useI18n } from '../../i18n';
import { useAppData } from '../AppData';
import { useConfirm } from '../common/Confirm';
import { useToast } from '../common/Toast';
import { NumberField } from '../common/NumberField';

/** Type an actual daily total by hand. The forecast can use daily totals without hourly data. */
export function ManualEntry() {
  const { t, fmt } = useI18n();
  const { storage, daily, hourly, reloadSales } = useAppData();
  const confirm = useConfirm();
  const toast = useToast();
  const [date, setDate] = useState(addDays(todayLocal(), -1));
  const [sales, setSales] = useState<number | null>(null);
  const [error, setError] = useState(false);

  return (
    <section className="card" data-tour="manual" aria-labelledby="manual-title">
      <h2 id="manual-title">{t('history.manual.title')}</h2>
      <p className="muted">{t('history.manual.help')}</p>
      <form
        className="form-row"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!isValidISODate(date) || sales === null || sales < 0) {
            setError(true);
            return;
          }
          setError(false);
          const existing = daily.find((d) => d.date === date);
          if (existing) {
            const hasHourly = hourly.some((h) => h.date === date);
            const ok = await confirm({
              message: t('history.manual.replace.confirm', {
                date: fmt.dateMedium(date),
                amount: fmt.money(existing.sales),
                source: t(existing.source === 'import' ? 'history.stored.source.import' : 'history.stored.source.manual'),
                newAmount: fmt.money(sales),
              }),
              ...(hasHourly ? { detail: t('history.manual.replace.hourly') } : {}),
            });
            if (!ok) return;
          }
          await storage.putManualDaily(date, sales);
          await reloadSales();
          toast(t('history.manual.saved', { amount: fmt.money(sales), date: fmt.dateMedium(date) }));
          setSales(null);
        }}
      >
        <label className="field">
          <span className="field-label">{t('history.manual.date')}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <div className="field">
          <span className="field-label">{t('history.manual.sales')}</span>
          <div className="money-input">
            <span aria-hidden="true">$</span>
            <NumberField value={sales} label={t('history.manual.sales')} onValue={setSales} max={10_000_000} />
          </div>
        </div>
        <button type="submit" className="btn btn-primary">
          {t('history.manual.save')}
        </button>
      </form>
      {error && <p className="field-error">{t('history.manual.invalid')}</p>}
      {!SALES_IMPORT_ENABLED && <p className="muted small">{t('history.import.soon')}</p>}
    </section>
  );
}
