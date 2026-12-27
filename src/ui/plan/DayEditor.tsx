import type { DayView, WeekView } from '../../calc/plan';
import type { DayPlan } from '../../model';
import { cellKey } from '../../calc/plan';
import { resetCell, resetDay, setCell } from '../../calc/planEdits';
import { useI18n } from '../../i18n';
import { usePlanSession } from './session';
import { HoursCell } from './HoursCell';
import { SalesField, SplitField } from './DayFields';

/** Phone-friendly view of one day: sales, split, and a sections × blocks grid. */
export function DayEditor({ day, view, week }: { day: DayPlan; view: DayView; week: WeekView }) {
  const { t, fmt, name } = useI18n();
  const { update } = usePlanSession();
  const { sections, blocks } = week.settings;
  const dayName = fmt.weekdayLong(day.date);

  return (
    <div className="day-editor">
      <h2 className="day-title">{fmt.dayShort(day.date)}</h2>
      <div className="day-fields">
        <SalesField day={day} view={view} />
        <SplitField day={day} view={view} settings={week.settings} />
      </div>

      <table className="grid day-grid" data-tour="hours">
        <caption className="sr-only">{t('grid.hoursTitle')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('grid.section')}</th>
            {blocks.map((b) => (
              <th scope="col" key={b.id}>
                {name(b.name)}
              </th>
            ))}
            <th scope="col">{t('common.total')}</th>
          </tr>
        </thead>
        <tbody>
          {sections.map((s, si) => (
            <tr key={s.id}>
              <th scope="row" className="section-name">
                {name(s.name)}
              </th>
              {blocks.map((b, bi) => {
                const cell = view.cells[si]![bi]!;
                const key = cellKey(s.id, day.date, b.id);
                return (
                  <td key={b.id}>
                    <HoursCell
                      cell={cell}
                      label={t('grid.cellLabel', { section: name(s.name), block: name(b.name), day: dayName })}
                      onSet={(h) => update((p) => setCell(p, key, h))}
                      onReset={() => update((p) => resetCell(p, key))}
                    />
                  </td>
                );
              })}
              <td className="total">{fmt.hours(view.sectionTotals[si]!)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t('grid.blockTotals')}</th>
            {blocks.map((b, bi) => (
              <td key={b.id} className="total">
                {fmt.hours(view.blockTotals[bi]!)}
              </td>
            ))}
            <td className="total grand">{fmt.hours(view.coreHours)}</td>
          </tr>
        </tfoot>
      </table>

      <button
        type="button"
        className="btn"
        disabled={view.editedCount === 0}
        onClick={() => update((p) => resetDay(p, day.date))}
      >
        {t('plan.resetDay')}
      </button>
    </div>
  );
}
