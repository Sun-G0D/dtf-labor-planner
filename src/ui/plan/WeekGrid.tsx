import type { WeekView } from '../../calc/plan';
import type { WeekPlan } from '../../model';
import { cellKey } from '../../calc/plan';
import { resetCell, setCell } from '../../calc/planEdits';
import { useI18n } from '../../i18n';
import { usePlanSession } from './session';
import { HoursCell } from './HoursCell';
import { SalesField, SplitField } from './DayFields';

/** The whole week in one table: sections × days, each day split into blocks. For wider screens. */
export function WeekGrid({ plan, week }: { plan: WeekPlan; week: WeekView }) {
  const { t, fmt, name } = useI18n();
  const { update } = usePlanSession();
  const { sections, blocks } = week.settings;
  const n = blocks.length;

  return (
    <div className="table-scroll">
      <table className="grid week-grid">
        <caption className="sr-only">{t('grid.hoursTitle')}</caption>
        <thead data-tour="sales split hours">
          <tr>
            <th scope="col" rowSpan={2}>
              {t('grid.section')}
            </th>
            {week.days.map((d) => (
              <th scope="colgroup" colSpan={n} key={d.date} className="day-head">
                {fmt.dayShort(d.date)}
              </th>
            ))}
            <th scope="col" rowSpan={2}>
              {t('grid.weekTotal')}
            </th>
          </tr>
          <tr>
            {week.days.map((d) =>
              blocks.map((b) => (
                <th scope="col" key={`${d.date}-${b.id}`} className="block-head">
                  {name(b.name)}
                </th>
              )),
            )}
          </tr>
        </thead>
        <tbody>
          <tr className="row-sales" data-tour="sales">
            <th scope="row">{t('day.sales')}</th>
            {plan.days.map((day, di) => (
              <td colSpan={n} key={day.date}>
                <SalesField day={day} view={week.days[di]!} compact />
              </td>
            ))}
            <td className="total">{fmt.money(week.sales)}</td>
          </tr>
          <tr className="row-split" data-tour="split">
            <th scope="row">{t('split.title')}</th>
            {plan.days.map((day, di) => (
              <td colSpan={n} key={day.date}>
                <SplitField day={day} view={week.days[di]!} settings={week.settings} compact />
              </td>
            ))}
            <td />
          </tr>
          {sections.map((s, si) => (
            <tr key={s.id} data-tour="hours">
              <th scope="row" className="section-name">
                {name(s.name)}
              </th>
              {week.days.map((d) =>
                blocks.map((b, bi) => {
                  const key = cellKey(s.id, d.date, b.id);
                  return (
                    <td key={key}>
                      <HoursCell
                        compact
                        cell={d.cells[si]![bi]!}
                        label={t('grid.cellLabel', {
                          section: name(s.name),
                          block: name(b.name),
                          day: fmt.weekdayLong(d.date),
                        })}
                        onSet={(h) => update((p) => setCell(p, key, h))}
                        onReset={() => update((p) => resetCell(p, key))}
                      />
                    </td>
                  );
                }),
              )}
              <td className="total">{fmt.hours(week.sectionTotals[si]!)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t('grid.blockTotals')}</th>
            {week.days.map((d) =>
              blocks.map((b, bi) => (
                <td key={`${d.date}-${b.id}`} className="total">
                  {fmt.hours(d.blockTotals[bi]!)}
                </td>
              )),
            )}
            <td />
          </tr>
          <tr>
            <th scope="row">{t('grid.dayTotal')}</th>
            {week.days.map((d) => (
              <td key={d.date} colSpan={n} className="total">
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
