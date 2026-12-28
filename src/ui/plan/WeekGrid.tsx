import type { WeekView } from '../../calc/plan';
import type { WeekPlan } from '../../model';
import { cellKey } from '../../calc/plan';
import { resetCell, setCell } from '../../calc/planEdits';
import { useI18n } from '../../i18n';
import { usePlanSession } from './session';
import { HoursCell } from './HoursCell';
import { SalesField } from './SalesField';

/** The whole week in one table: sections × days. For wider screens. */
export function WeekGrid({ plan, week }: { plan: WeekPlan; week: WeekView }) {
  const { t, fmt, name } = useI18n();
  const { update } = usePlanSession();

  return (
    <div className="table-scroll">
      <table className="grid week-grid">
        <caption className="sr-only">{t('grid.hoursTitle')}</caption>
        <thead data-tour="sales hours">
          <tr>
            <th scope="col">{t('grid.section')}</th>
            {week.days.map((d) => (
              <th scope="col" key={d.date} className="day-head">
                {fmt.dayShort(d.date)}
              </th>
            ))}
            <th scope="col">{t('grid.weekTotal')}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="row-sales" data-tour="sales">
            <th scope="row">{t('day.sales')}</th>
            {plan.days.map((day, di) => (
              <td key={day.date}>
                <SalesField day={day} view={week.days[di]!} compact />
              </td>
            ))}
            <td className="total">{fmt.money(week.sales)}</td>
          </tr>
          {week.settings.sections.map((s, si) => (
            <tr key={s.id} data-tour="hours">
              <th scope="row" className="section-name">
                {name(s.name)}
              </th>
              {week.days.map((d) => {
                const cell = d.cells[si]![0]!; // one block: the whole day
                const key = cellKey(s.id, d.date, cell.blockId);
                return (
                  <td key={key}>
                    <HoursCell
                      compact
                      cell={cell}
                      label={t('grid.cellLabel', { section: name(s.name), day: fmt.weekdayLong(d.date) })}
                      onSet={(h) => update((p) => setCell(p, key, h))}
                      onReset={() => update((p) => resetCell(p, key))}
                    />
                  </td>
                );
              })}
              <td className="total">{fmt.hours(week.sectionTotals[si]!)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t('common.total')}</th>
            {week.days.map((d) => (
              <td key={d.date} className="total">
                {fmt.hours(d.coreHours)}
              </td>
            ))}
            <td className="total grand">{fmt.hours(week.coreHours)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
