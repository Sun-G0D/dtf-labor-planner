import { useState } from 'react';
import type { WeekView } from '../../calc/plan';
import { useI18n, type MessageKey } from '../../i18n';

/**
 * The budget meter. Always on screen while planning (pinned to the bottom on
 * phones). Status is shown as a word AND a color AND numbers, never color alone.
 */
export function Meter({ week }: { week: WeekView }) {
  const { t, fmt } = useI18n();
  const [open, setOpen] = useState(false);
  const { meter, settings, budget } = week;
  const status = meter.status;
  const statusWord = t(`meter.status.${status}` as MessageKey);
  const ceiling = settings.ceilingPct;
  // Bar: 0 … ceiling × 1.15, so going over is visible.
  const scale = ceiling * 1.15;
  const w = (pct: number | null) => `${Math.min(100, Math.max(0, ((pct ?? 0) / scale) * 100))}%`;
  const hoursLeftText =
    meter.hoursLeft >= 0
      ? t('meter.hoursLeft', { hours: fmt.hours(round2(meter.hoursLeft)) })
      : t('meter.hoursOver', { hours: fmt.hours(round2(-meter.hoursLeft)) });

  return (
    <section className={`meter meter-${status}`} data-tour="meter" aria-label={t('meter.title')}>
      {open && (
        <div className="meter-details" id="meter-details">
          <dl className="meter-dl">
            <dt>{t('meter.weekSales')}</dt>
            <dd>{fmt.money(week.sales)}</dd>
            <dt>{t('meter.coreHours')}</dt>
            <dd>
              {fmt.hours(week.coreHours)} / {fmt.hours(round2(budget.coreHours))} ({t('meter.coreBudget')})
            </dd>
            <dt>{t('meter.extraHours')}</dt>
            <dd>{fmt.hours(week.extraHours)}</dd>
            <dt>{t('meter.totalHours')}</dt>
            <dd>
              {fmt.hours(week.totalHours)} / {fmt.hours(round2(budget.ceilingHours))} ({t('meter.ceilingBudget')})
            </dd>
            <dt>{t('meter.cushion')}</dt>
            <dd>{t('common.hoursUnit', { hours: fmt.hours(round2(budget.cushionHours)) })}</dd>
          </dl>
          <p className="meter-perday-title">{t('meter.perDay')}</p>
          <table className="meter-perday">
            <thead>
              <tr>
                <th scope="col"></th>
                {week.days.map((d) => (
                  <th scope="col" key={d.date}>
                    {fmt.weekdayShort(d.date)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t('week.corePct')}</th>
                {week.days.map((d) => (
                  <td key={d.date}>{fmt.pct(d.corePct, 1)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('week.totalPct')}</th>
                {week.days.map((d) => (
                  <td key={d.date}>{fmt.pct(d.totalPct, 1)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <div className="meter-bar-row">
        <span className={`status-pill status-${status}`} aria-label={t('meter.statusLabel', { status: statusWord })}>
          <span className="status-dot" aria-hidden="true" />
          {statusWord}
        </span>
        <div className="meter-figures">
          <span className="meter-fig">
            <span className="meter-fig-label">{t('meter.core')}</span>{' '}
            <strong>{fmt.pct(meter.corePct)}</strong>{' '}
            <span className="meter-fig-ref">{t('meter.target', { pct: fmt.pct(settings.coreTargetPct, 1) })}</span>
          </span>
          <span className="meter-fig">
            <span className="meter-fig-label">{t('meter.total')}</span>{' '}
            <strong>{fmt.pct(meter.totalPct)}</strong>{' '}
            <span className="meter-fig-ref">{t('meter.ceiling', { pct: fmt.pct(ceiling, 1) })}</span>
          </span>
          {status !== 'nosales' && <span className="meter-fig meter-left">{hoursLeftText}</span>}
        </div>
        <button
          type="button"
          className="btn btn-small meter-toggle"
          aria-expanded={open}
          aria-controls="meter-details"
          onClick={() => setOpen((o) => !o)}
        >
          {t('meter.details')} {open ? '▾' : '▴'}
        </button>
      </div>
      <div className="meter-track" aria-hidden="true">
        <div className="meter-fill-core" style={{ width: w(meter.corePct) }} />
        <div className="meter-fill-total" style={{ left: w(meter.corePct), width: `calc(${w(meter.totalPct)} - ${w(meter.corePct)})` }} />
        <div className="meter-mark meter-mark-target" style={{ left: w(settings.coreTargetPct) }} />
        <div className="meter-mark meter-mark-warn" style={{ left: w(ceiling - settings.warningMarginPts) }} />
        <div className="meter-mark meter-mark-ceiling" style={{ left: w(ceiling) }} />
      </div>
    </section>
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
