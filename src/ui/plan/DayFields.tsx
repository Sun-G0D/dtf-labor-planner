import { useState } from 'react';
import type { DayPlan, Settings } from '../../model';
import type { DayView } from '../../calc/plan';
import { setDaySales, setDaySplit } from '../../calc/planEdits';
import { useI18n } from '../../i18n';
import { NumberField } from '../common/NumberField';
import { usePlanSession } from './session';
import { forecastBasisText, splitBasisText } from './labels';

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

/** The split of a day's hours across blocks (AM/PM). With N blocks, the last one is "the rest". */
export function SplitField({
  day,
  view,
  settings,
  compact,
}: {
  day: DayPlan;
  view: DayView;
  settings: Settings;
  compact?: boolean;
}) {
  const i18n = useI18n();
  const { t, fmt, name } = i18n;
  const { update } = usePlanSession();
  const [bad, setBad] = useState(false);
  const blocks = settings.blocks;
  const editable = blocks.slice(0, -1);
  const last = blocks[blocks.length - 1]!;
  const suggestedText = blocks.map((b) => fmt.num(day.suggestedSplit.pct[b.id] ?? 0)).join('/');

  const setBlock = (blockId: string, n: number | null) => {
    if (n === null) {
      update((p) => setDaySplit(p, day.date, undefined));
      setBad(false);
      return;
    }
    const next: Record<string, number> = { ...view.splitPct, [blockId]: n };
    const othersSum = editable.reduce((a, b) => a + (next[b.id] ?? 0), 0);
    const rest = Math.round((100 - othersSum) * 10) / 10;
    if (rest < 0) {
      setBad(true);
      return;
    }
    setBad(false);
    next[last.id] = rest;
    update((p) => setDaySplit(p, day.date, next));
  };

  return (
    <div
      data-tour={compact ? undefined : 'split'}
      className={`field split-field${view.splitEdited ? ' is-edited' : ''}`}
    >
      {!compact && <span className="field-label">{t('split.title')}</span>}
      <div className="split-inputs">
        {editable.map((b) => (
          <label key={b.id} className="split-part">
            <span className="split-name">{name(b.name)}</span>
            <NumberField
              value={view.splitPct[b.id] ?? 0}
              label={t('split.label', { block: name(b.name), day: fmt.weekdayLong(day.date) })}
              onValue={(n) => setBlock(b.id, n)}
              max={100}
              invalid={bad}
            />
            <span aria-hidden="true">%</span>
          </label>
        ))}
        <span className="split-part split-rest">
          <span className="split-name">{name(last.name)}</span> {fmt.num(view.splitPct[last.id] ?? 0)}%
        </span>
      </div>
      {bad && <p className="field-error">{t('split.invalid')}</p>}
      <div className="field-note">
        {view.splitEdited ? (
          <>
            <span className="badge badge-edited">{t('common.edited')}</span>{' '}
            <button type="button" className="link-btn" onClick={() => setBlock(editable[0]!.id, null)}>
              {t('split.use', { split: suggestedText })}
            </button>
          </>
        ) : (
          splitBasisText(i18n, day.suggestedSplit.basis, day.date)
        )}
      </div>
    </div>
  );
}
