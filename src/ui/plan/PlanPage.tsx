import { useEffect, useMemo, useState } from 'react';
import { computeWeek } from '../../calc/plan';
import { resetWeek } from '../../calc/planEdits';
import { addDays, isValidISODate } from '../../calc/dates';
import { useI18n, type MessageKey } from '../../i18n';
import { useAppData } from '../AppData';
import { useConfirm } from '../common/Confirm';
import { usePlanSession } from './session';
import { Meter } from './Meter';
import { DayEditor } from './DayEditor';
import { WeekGrid } from './WeekGrid';
import { WeekSummary } from './WeekSummary';
import { ExtrasList } from './ExtrasList';
import { PrintView } from './PrintView';

const WIDE = '(min-width: 900px)';

function useIsWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

export function PlanPage() {
  const { t, fmt, tPlural } = useI18n();
  const { plans } = useAppData();
  const session = usePlanSession();
  const { plan, update } = session;
  const confirm = useConfirm();
  const week = useMemo(() => computeWeek(plan), [plan]);
  const isWide = useIsWide();
  const [view, setView] = useState<'day' | 'week'>(isWide ? 'week' : 'day');
  const [dayIndex, setDayIndex] = useState(0);
  const lastDate = plan.days[plan.days.length - 1]!.date;
  const day = plan.days[dayIndex]!;

  return (
    <div className="plan-page">
      <h1 className="sr-only">{t('plan.title')}</h1>

      <section className="card week-bar" data-tour="week" aria-label={t('plan.weekStart')}>
        <div className="week-picker">
          <button
            type="button"
            className="btn btn-icon"
            aria-label={t('plan.prevWeek')}
            onClick={() => void session.openWeek(addDays(plan.weekStart, -7))}
          >
            ◀
          </button>
          <label className="field week-start-field">
            <span className="field-label">{t('plan.weekStart')}</span>
            <input
              type="date"
              value={plan.weekStart}
              onChange={(e) => {
                if (isValidISODate(e.target.value)) void session.openWeek(e.target.value);
              }}
            />
          </label>
          <button
            type="button"
            className="btn btn-icon"
            aria-label={t('plan.nextWeek')}
            onClick={() => void session.openWeek(addDays(plan.weekStart, 7))}
          >
            ▶
          </button>
        </div>
        <p className="week-range">
          {t('plan.weekRange', { from: fmt.dateMedium(plan.weekStart), to: fmt.dateMedium(lastDate) })}{' '}
          <span className={`badge badge-status-${session.status}`}>{t(`plan.status.${session.status}` as MessageKey)}</span>
        </p>
        <details className="saved-plans" data-tour="saved-plans">
          <summary>
            {t('plan.savedPlans')} ({plans.length})
          </summary>
          {plans.length === 0 ? (
            <p className="muted">{t('plan.noSavedPlans')}</p>
          ) : (
            <ul className="saved-list">
              {plans.map((p) => (
                <li key={p.weekStart}>
                  <span>
                    {t('plan.weekRange', {
                      from: fmt.dateMedium(p.weekStart),
                      to: fmt.dateMedium(addDays(p.weekStart, 6)),
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={p.weekStart === plan.weekStart}
                    onClick={() => void session.openWeek(p.weekStart)}
                  >
                    {t('plan.openPlan')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </details>
      </section>

      {session.needsRefresh && (
        <div className="notice" role="note">
          <p>
            {t('plan.refresh.note')} {t('plan.refresh.help')}
          </p>
          <button type="button" className="btn btn-primary-outline" onClick={session.refresh}>
            {t('plan.refresh.button')}
          </button>
        </div>
      )}
      {week.missingSalesDays.length > 0 && (
        <div className="notice notice-warn" role="note">
          {tPlural('plan.missingSales', week.missingSalesDays.length)}
        </div>
      )}

      <div className="view-toggle segmented" data-tour="view" role="group" aria-label={t('plan.view.label')}>
        <button type="button" aria-pressed={view === 'day'} onClick={() => setView('day')}>
          {t('plan.view.day')}
        </button>
        <button type="button" aria-pressed={view === 'week'} onClick={() => setView('week')}>
          {t('plan.view.week')}
        </button>
      </div>

      {view === 'day' ? (
        <section className="card">
          <div className="day-tabs" data-tour="view" role="tablist" aria-label={t('plan.daysLabel')}>
            {week.days.map((d, i) => (
              <button
                key={d.date}
                type="button"
                role="tab"
                aria-selected={i === dayIndex}
                className={`day-tab${d.sales === null ? ' is-missing' : ''}`}
                onClick={() => setDayIndex(i)}
              >
                <span className="day-tab-name">{fmt.weekdayShort(d.date)}</span>
                <span className="day-tab-date">{fmt.dateShort(d.date)}</span>
                <span className="day-tab-hours">{t('common.hoursUnit', { hours: fmt.hours(d.coreHours) })}</span>
                {(d.editedCount > 0 || d.salesEdited || d.splitEdited) && (
                  <span className="dot" aria-label={t('common.edited')} />
                )}
              </button>
            ))}
          </div>
          <DayEditor day={day} view={week.days[dayIndex]!} week={week} />
        </section>
      ) : (
        <section className="card">
          <WeekGrid plan={plan} week={week} />
        </section>
      )}

      <WeekSummary week={week} />

      <ExtrasList plan={plan} defaultDate={day.date} />

      <section className="card actions">
        <button type="button" className="btn btn-primary btn-big" data-tour="save" onClick={() => void session.save()} disabled={!session.dirty && session.isSaved}>
          {t('plan.save')}
        </button>
        <button type="button" className="btn" data-tour="print" onClick={() => window.print()}>
          {t('plan.print')}
        </button>
        <button
          type="button"
          className="btn"
          disabled={week.editedCount === 0}
          onClick={async () => {
            const ok = await confirm({
              message: t('plan.resetWeek.confirm'),
              confirmLabel: t('plan.resetWeek'),
              danger: true,
            });
            if (ok) update(resetWeek);
          }}
        >
          {t('plan.resetWeek')}
        </button>
        {session.isSaved && (
          <button type="button" className="btn btn-danger-outline" onClick={() => void session.deleteSaved()}>
            {t('plan.deletePlan')}
          </button>
        )}
      </section>

      <Meter week={week} />
      <PrintView plan={plan} week={week} />
    </div>
  );
}
