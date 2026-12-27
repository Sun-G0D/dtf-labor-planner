import { useState } from 'react';
import type { ExtraEntry, ExtraType, WeekPlan } from '../../model';
import { addExtra, removeExtra, updateExtra } from '../../calc/planEdits';
import { useI18n } from '../../i18n';
import { NumberField } from '../common/NumberField';
import { useConfirm } from '../common/Confirm';
import { usePlanSession } from './session';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Training and extra shifts: hours that count toward the ceiling but not the core. */
export function ExtrasList({ plan, defaultDate }: { plan: WeekPlan; defaultDate: string }) {
  const { t, fmt, name } = useI18n();
  const { update } = usePlanSession();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<ExtraEntry | null>(null);
  const sections = plan.settingsSnapshot.sections;
  const sectionName = (id?: string) => {
    if (!id) return null;
    const s = sections.find((x) => x.id === id);
    return s ? name(s.name) : t('extras.removedSection');
  };
  const sorted = [...plan.extras].sort((a, b) => a.date.localeCompare(b.date));
  const total = sorted.reduce((a, e) => a + Math.round(e.hours * 100), 0) / 100;

  return (
    <section className="card extras" data-tour="extras" aria-labelledby="extras-title">
      <h2 id="extras-title">{t('extras.title')}</h2>
      <p className="muted">{t('extras.help')}</p>
      {sorted.length === 0 ? (
        <p className="muted">{t('extras.empty')}</p>
      ) : (
        <ul className="extras-list">
          {sorted.map((e) => (
            <li key={e.id} className="extras-item">
              <div className="extras-main">
                <strong>{t('common.hoursUnit', { hours: fmt.hours(e.hours) })}</strong>{' '}
                <span className={`badge badge-${e.type}`}>{t(e.type === 'training' ? 'extras.type.training' : 'extras.type.extra')}</span>{' '}
                <span>{fmt.dayShort(e.date)}</span>
                {e.sectionId && <span> · {sectionName(e.sectionId)}</span>}
                {e.note && <div className="muted extras-note">{e.note}</div>}
              </div>
              <div className="extras-actions">
                <button type="button" className="btn btn-small" onClick={() => setEditing(e)}>
                  {t('extras.edit')}
                </button>
                <button
                  type="button"
                  className="btn btn-small btn-danger-outline"
                  onClick={async () => {
                    const ok = await confirm({
                      message: t('extras.delete.confirm', { hours: fmt.hours(e.hours), day: fmt.dayShort(e.date) }),
                      confirmLabel: t('common.delete'),
                      danger: true,
                    });
                    if (ok) update((p) => removeExtra(p, e.id));
                  }}
                >
                  {t('common.delete')}
                </button>
              </div>
            </li>
          ))}
          <li className="extras-total">
            {t('common.total')}: <strong>{t('common.hoursUnit', { hours: fmt.hours(total) })}</strong>
          </li>
        </ul>
      )}

      {editing ? (
        <ExtraForm
          key={editing.id}
          plan={plan}
          initial={editing}
          onCancel={() => setEditing(null)}
          onSave={(entry) => {
            update((p) => (p.extras.some((x) => x.id === entry.id) ? updateExtra(p, entry) : addExtra(p, entry)));
            setEditing(null);
          }}
        />
      ) : (
        <button
          type="button"
          className="btn btn-primary-outline"
          onClick={() => setEditing({ id: newId(), date: defaultDate, hours: 0, type: 'training' })}
        >
          + {t('extras.add')}
        </button>
      )}
    </section>
  );
}

function ExtraForm({
  plan,
  initial,
  onSave,
  onCancel,
}: {
  plan: WeekPlan;
  initial: ExtraEntry;
  onSave(e: ExtraEntry): void;
  onCancel(): void;
}) {
  const { t, fmt, name } = useI18n();
  const [entry, setEntry] = useState<ExtraEntry>(initial);
  const [hoursError, setHoursError] = useState(false);
  const set = (patch: Partial<ExtraEntry>) => setEntry((e) => ({ ...e, ...patch }));

  return (
    <form
      className="extra-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!(entry.hours > 0)) {
          setHoursError(true);
          return;
        }
        const clean: ExtraEntry = { id: entry.id, date: entry.date, hours: entry.hours, type: entry.type };
        if (entry.sectionId) clean.sectionId = entry.sectionId;
        if (entry.note?.trim()) clean.note = entry.note.trim();
        onSave(clean);
      }}
    >
      <fieldset className="segmented">
        <legend>{t('extras.type')}</legend>
        {(['training', 'extra'] as ExtraType[]).map((ty) => (
          <label key={ty} className={entry.type === ty ? 'is-selected' : ''}>
            <input type="radio" name="extra-type" checked={entry.type === ty} onChange={() => set({ type: ty })} />
            {t(ty === 'training' ? 'extras.type.training' : 'extras.type.extra')}
          </label>
        ))}
      </fieldset>
      <div className="form-row">
        <label className="field">
          <span className="field-label">{t('extras.day')}</span>
          <select value={entry.date} onChange={(e) => set({ date: e.target.value })}>
            {plan.days.map((d) => (
              <option key={d.date} value={d.date}>
                {fmt.dayShort(d.date)}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span className="field-label">{t('extras.hours')}</span>
          <NumberField
            value={entry.hours || null}
            label={t('extras.hours')}
            onValue={(n) => {
              setHoursError(false);
              set({ hours: n ?? 0 });
            }}
            max={24 * 20}
            invalid={hoursError}
          />
          {hoursError && <p className="field-error">{t('extras.invalidHours')}</p>}
        </div>
      </div>
      <label className="field">
        <span className="field-label">
          {t('extras.section')} <span className="muted">({t('common.optional')})</span>
        </span>
        <select value={entry.sectionId ?? ''} onChange={(e) => set({ sectionId: e.target.value || undefined })}>
          <option value="">{t('extras.noSection')}</option>
          {plan.settingsSnapshot.sections.map((s) => (
            <option key={s.id} value={s.id}>
              {name(s.name)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field-label">
          {t('extras.note')} <span className="muted">({t('common.optional')})</span>
        </span>
        <input type="text" value={entry.note ?? ''} onChange={(e) => set({ note: e.target.value })} maxLength={200} />
      </label>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="btn btn-primary">
          {t('extras.save')}
        </button>
      </div>
    </form>
  );
}
