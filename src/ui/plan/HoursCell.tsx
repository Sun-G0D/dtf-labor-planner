import type { CellView } from '../../calc/plan';
import { useI18n } from '../../i18n';
import { NumberField } from '../common/NumberField';

/**
 * One editable hours cell. Edited cells are tinted, marked with a dot, and
 * show the suggested number as a reset button. Clearing the box also resets it.
 */
export function HoursCell({
  cell,
  label,
  compact,
  onSet,
  onReset,
}: {
  cell: CellView;
  label: string;
  compact?: boolean;
  onSet(hours: number): void;
  onReset(): void;
}) {
  const { t, fmt } = useI18n();
  const suggested = fmt.hours(cell.suggested);
  return (
    <div className={`hours-cell${cell.edited ? ' is-edited' : ''}`}>
      <NumberField
        value={cell.value}
        label={cell.edited ? `${label} ${t('grid.editedSr')}` : label}
        onValue={(n) => (n === null ? onReset() : onSet(n))}
        max={24 * 20}
      />
      {cell.edited && (
        <button
          type="button"
          className={`cell-reset${compact ? ' is-compact' : ''}`}
          onClick={onReset}
          aria-label={t('grid.resetCell', { hours: suggested })}
          title={t('grid.resetCell', { hours: suggested })}
        >
          {compact ? '↺' : t('grid.suggestedReset', { hours: suggested })}
        </button>
      )}
    </div>
  );
}
