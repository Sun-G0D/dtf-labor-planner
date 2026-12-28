import type { DayPlan } from '../../model';
import type { DayView } from '../../calc/plan';
import { setDaySales } from '../../calc/planEdits';
import { useI18n } from '../../i18n';
import { NumberField } from '../common/NumberField';
import { usePlanSession } from './session';
import { forecastBasisText } from './labels';

/** A day's sales: the forecast (with what it's based on) or the manager's own number. */
export function SalesField({ day, view, compact }: { day: DayPlan; view: DayView; compact?: boolean }) {
  const i18n = useI18n();
  const { t, fmt } = i18n;
  const { update } = usePlanSession();
  const missing = view.sales === null;
  const basis = forecastBasisText(i18n, day.forecast.basis);
  const basisDates =
    day.forecast.basis.kind === 'average'
      ? t('forecast.basis.dates', { dates: day.forecast.basis.dates.map(fmt.dateShort).join(', ') })
      : undefined;
  return (
    <div
      data-tour={compact ? undefined : 'sales'}
      className={`field sales-field${missing ? ' is-missing' : ''}${view.salesEdited ? ' is-edited' : ''}`}
    >
      {!compact && <span className="field-label">{t('day.sales')}</span>}
      <div className="money-input">
        <span aria-hidden="true">$</span>
        <NumberField
          value={view.sales}
          label={t('day.salesLabel', { day: fmt.weekdayLong(day.date) })}
          onValue={(n) => update((p) => setDaySales(p, day.date, n ?? undefined))}
          max={10_000_000}
          placeholder={t('forecast.needed')}
        />
      </div>
      <div className="field-note">
        {view.salesEdited ? (
          <>
            <span className="badge badge-edited">{t('common.edited')}</span>{' '}
            <button
              type="button"
              className="link-btn"
              onClick={() => update((p) => setDaySales(p, day.date, undefined))}
            >
              {day.forecast.sales !== null ? t('forecast.use', { amount: fmt.money(day.forecast.sales) }) : t('forecast.clear')}
            </button>
          </>
        ) : (
          <span title={basisDates}>{basis}</span>
        )}
      </div>
    </div>
  );
}
