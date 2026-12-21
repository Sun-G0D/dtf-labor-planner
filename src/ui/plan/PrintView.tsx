import type { WeekView } from '../../calc/plan';
import type { WeekPlan } from '../../model';
import { useI18n, type MessageKey } from '../../i18n';

/** Shown only when printing (or saving as PDF): the full week, extras and budget, no buttons. */
export function PrintView({ plan, week }: { plan: WeekPlan; week: WeekView }) {
  const { t, fmt, name } = useI18n();
  const { sections, blocks } = week.settings;
  const n = blocks.length;
  const last = plan.days[plan.days.length - 1]!.date;
  const sectionName = (id?: string) => {
    const s = sections.find((x) => x.id === id);
    return s ? name(s.name) : '';
  };
  return (
    <div className="print-only print-view">
      <h1>{t('print.title')}</h1>
      <p>
        {t('print.week', { from: fmt.dateMedium(plan.weekStart), to: fmt.dateMedium(last) })} ·{' '}
        {t('print.printed', { date: fmt.timestamp(new Date().toISOString()) })}
      </p>
      <table className="print-table">
        <thead>
          <tr>
            <th rowSpan={2}>{t('grid.section')}</th>
            {week.days.map((d) => (
              <th key={d.date} colSpan={n}>
                {fmt.dayShort(d.date)}
              </th>
            ))}
            <th rowSpan={2}>{t('grid.weekTotal')}</th>
          </tr>
          <tr>
            {week.days.map((d) => blocks.map((b) => <th key={`${d.date}-${b.id}`}>{name(b.name)}</th>))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>{t('day.sales')}</th>
            {week.days.map((d) => (
              <td key={d.date} colSpan={n}>
                {d.sales === null ? t('common.dash') : fmt.money(d.sales)}
              </td>
            ))}
            <td>{fmt.money(week.sales)}</td>
          </tr>
          {sections.map((s, si) => (
            <tr key={s.id}>
              <th>{name(s.name)}</th>
              {week.days.map((d) =>
                blocks.map((b, bi) => {
                  const c = d.cells[si]![bi]!;
                  return (
                    <td key={`${d.date}-${b.id}`} className={c.edited ? 'edited' : ''}>
                      {fmt.hours(c.value)}
                      {c.edited ? '*' : ''}
                    </td>
                  );
                }),
              )}
              <td>{fmt.hours(week.sectionTotals[si]!)}</td>
            </tr>
          ))}
          <tr className="row-strong">
            <th>{t('week.core')}</th>
            {week.days.map((d) => (
              <td key={d.date} colSpan={n}>
                {fmt.hours(d.coreHours)}
              </td>
            ))}
            <td>{fmt.hours(week.coreHours)}</td>
          </tr>
          <tr>
            <th>{t('week.extras')}</th>
            {week.days.map((d) => (
              <td key={d.date} colSpan={n}>
                {fmt.hours(d.extraHours)}
              </td>
            ))}
            <td>{fmt.hours(week.extraHours)}</td>
          </tr>
          <tr className="row-strong">
            <th>{t('week.total')}</th>
            {week.days.map((d) => (
              <td key={d.date} colSpan={n}>
                {fmt.hours(d.totalHours)}
              </td>
            ))}
            <td>{fmt.hours(week.totalHours)}</td>
          </tr>
        </tbody>
      </table>
      <p className="print-footnote">* {t('common.edited')}</p>

      {plan.extras.length > 0 && (
        <>
          <h2>{t('print.extras')}</h2>
          <ul>
            {[...plan.extras]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((e) => (
                <li key={e.id}>
                  {fmt.dayShort(e.date)} — {t('common.hoursUnit', { hours: fmt.hours(e.hours) })} —{' '}
                  {t(e.type === 'training' ? 'extras.type.training' : 'extras.type.extra')}
                  {e.sectionId ? ` — ${sectionName(e.sectionId)}` : ''}
                  {e.note ? ` — ${e.note}` : ''}
                </li>
              ))}
          </ul>
        </>
      )}

      <h2>{t('print.budget')}</h2>
      <p>
        <strong>{t(`meter.status.${week.meter.status}` as MessageKey)}</strong> · {t('meter.core')}{' '}
        {fmt.pct(week.meter.corePct)} ({t('meter.target', { pct: fmt.pct(week.settings.coreTargetPct, 1) })}) ·{' '}
        {t('meter.total')} {fmt.pct(week.meter.totalPct)} ({t('meter.ceiling', { pct: fmt.pct(week.settings.ceilingPct, 1) })}) ·{' '}
        {t('meter.ceilingBudget')} {t('common.hoursUnit', { hours: fmt.hours(Math.round(week.budget.ceilingHours * 100) / 100) })}
      </p>
    </div>
  );
}
