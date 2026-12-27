import type { WeekView } from '../../calc/plan';
import { useI18n } from '../../i18n';

/** Compact, read-only week overview: hours per section per day, plus totals. */
export function WeekSummary({ week }: { week: WeekView }) {
  const { t, fmt, name } = useI18n();
  return (
    <details className="card week-summary" data-tour="summary">
      <summary>{t('week.summary')}</summary>
      <div className="table-scroll">
        <table className="grid summary-grid">
          <thead>
            <tr>
              <th scope="col">{t('grid.section')}</th>
              {week.days.map((d) => (
                <th scope="col" key={d.date}>
                  {fmt.weekdayShort(d.date)}
                </th>
              ))}
              <th scope="col">{t('grid.weekTotal')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{t('week.sales')}</th>
              {week.days.map((d) => (
                <td key={d.date}>{d.sales === null ? t('common.dash') : fmt.money(d.sales)}</td>
              ))}
              <td className="total">{fmt.money(week.sales)}</td>
            </tr>
            {week.settings.sections.map((s, si) => (
              <tr key={s.id}>
                <th scope="row">{name(s.name)}</th>
                {week.days.map((d) => (
                  <td key={d.date}>{fmt.hours(d.sectionTotals[si]!)}</td>
                ))}
                <td className="total">{fmt.hours(week.sectionTotals[si]!)}</td>
              </tr>
            ))}
            <tr className="row-strong">
              <th scope="row">{t('week.core')}</th>
              {week.days.map((d) => (
                <td key={d.date}>{fmt.hours(d.coreHours)}</td>
              ))}
              <td className="total">{fmt.hours(week.coreHours)}</td>
            </tr>
            <tr>
              <th scope="row">{t('week.extras')}</th>
              {week.days.map((d) => (
                <td key={d.date}>{fmt.hours(d.extraHours)}</td>
              ))}
              <td className="total">{fmt.hours(week.extraHours)}</td>
            </tr>
            <tr className="row-strong">
              <th scope="row">{t('week.total')}</th>
              {week.days.map((d) => (
                <td key={d.date}>{fmt.hours(d.totalHours)}</td>
              ))}
              <td className="total">{fmt.hours(week.totalHours)}</td>
            </tr>
            <tr>
              <th scope="row">{t('week.corePct')}</th>
              {week.days.map((d) => (
                <td key={d.date}>{fmt.pct(d.corePct, 1)}</td>
              ))}
              <td className="total">{fmt.pct(week.meter.corePct, 1)}</td>
            </tr>
            <tr>
              <th scope="row">{t('week.totalPct')}</th>
              {week.days.map((d) => (
                <td key={d.date}>{fmt.pct(d.totalPct, 1)}</td>
              ))}
              <td className="total">{fmt.pct(week.meter.totalPct, 1)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  );
}
