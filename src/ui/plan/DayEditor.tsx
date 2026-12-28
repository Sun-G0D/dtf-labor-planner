import type { DayView, WeekView } from '../../calc/plan';
import type { DayPlan } from '../../model';
import { cellKey } from '../../calc/plan';
import { resetCell, resetDay, setCell } from '../../calc/planEdits';
import { useI18n } from '../../i18n';
import { usePlanSession } from './session';
import { HoursCell } from './HoursCell';
import { SalesField } from './SalesField';

/** Phone-friendly view of one day: sales, and one hours box per section. */
export function DayEditor({ day, view, week }: { day: DayPlan; view: DayView; week: WeekView }) {
  const { t, fmt, name } = useI18n();
  const { update } = usePlanSession();
  const dayName = fmt.weekdayLong(day.date);

  return (
    <div className="day-editor">
      <h2 className="day-title">{fmt.dayShort(day.date)}</h2>
      <SalesField day={day} view={view} />

      <table className="grid day-grid" data-tour="hours">
        <caption className="sr-only">{t('grid.hoursTitle')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('grid.section')}</th>
            <th scope="col">{t('grid.hours')}</th>
          </tr>
        </thead>
        <tbody>
          {week.settings.sections.map((s, si) => {
            const cell = view.cells[si]![0]!; // one block: the whole day
            const key = cellKey(s.id, day.date, cell.blockId);
            return (
              <tr key={s.id}>
                <th scope="row" className="section-name">
                  {name(s.name)}
                </th>
                <td>
                  <HoursCell
                    cell={cell}
                    label={t('grid.cellLabel', { section: name(s.name), day: dayName })}
                    onSet={(h) => update((p) => setCell(p, key, h))}
                    onReset={() => update((p) => resetCell(p, key))}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t('common.total')}</th>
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
