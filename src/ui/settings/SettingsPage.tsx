import { useEffect, useState, type ReactNode } from 'react';
import type { Section, Settings } from '../../model';
import { defaultSettings } from '../../defaults';
import { sectionsTotalPct, validateSettings, type SettingsProblem } from '../../calc/validateSettings';
import { useI18n, type MessageKey } from '../../i18n';
import { useAppData } from '../AppData';
import { useConfirm } from '../common/Confirm';
import { useToast } from '../common/Toast';
import { NumberField } from '../common/NumberField';

const ROUNDING_OPTIONS = [0.1, 0.25, 0.5, 1];
const PROBLEM_KEY: Record<SettingsProblem, MessageKey> = {
  positive: 'validation.positive',
  nonNegative: 'validation.nonNegative',
  percent: 'validation.percent',
  weeks: 'validation.weeks',
  required: 'validation.required',
};

function newSectionId(): string {
  return `section-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function SettingsPage() {
  const { t, fmt, name } = useI18n();
  const { settings, saveSettings } = useAppData();
  const confirm = useConfirm();
  const toast = useToast();
  const [draft, setDraft] = useState<Settings>(() => structuredClone(settings));

  // If settings change elsewhere (e.g. Restore), start from them.
  useEffect(() => setDraft(structuredClone(settings)), [settings]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const problems = validateSettings(draft);
  const err = (field: string) => (problems[field] ? t(PROBLEM_KEY[problems[field]!]) : null);
  const set = (patch: Partial<Settings>) => setDraft((d) => ({ ...d, ...patch }));
  const setSection = (id: string, patch: Partial<Section>) =>
    set({ sections: draft.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const move = (i: number, dir: -1 | 1) => {
    const next = [...draft.sections];
    const [s] = next.splice(i, 1);
    next.splice(i + dir, 0, s!);
    set({ sections: next });
  };

  const [am, pm] = draft.blocks;
  const sum = sectionsTotalPct(draft);
  const diff = Math.round((sum - draft.coreTargetPct) * 100) / 100;

  return (
    <div className="settings-page">
      <h1>{t('settings.title')}</h1>
      <p className="muted" data-tour="old-plans">
        {t('settings.plansNote')}
      </p>

      <section className="card" data-tour="budget" aria-labelledby="set-budget">
        <h2 id="set-budget">{t('settings.group.budget')}</h2>
        <Field label={t('settings.hourlyRate')} error={err('hourlyRate')}>
          <NumberField value={draft.hourlyRate} label={t('settings.hourlyRate')} onValue={(n) => set({ hourlyRate: n ?? 0 })} max={1000} />
        </Field>
        <Field label={t('settings.coreTarget')} help={t('settings.coreTarget.help')} error={err('coreTargetPct')}>
          <NumberField value={draft.coreTargetPct} label={t('settings.coreTarget')} onValue={(n) => set({ coreTargetPct: n ?? 0 })} max={100} />
        </Field>
        <Field
          label={t('settings.ceiling')}
          help={t('settings.ceiling.help')}
          error={err('ceilingPct')}
          warning={draft.ceilingPct < draft.coreTargetPct ? t('settings.ceilingBelowCore') : null}
        >
          <NumberField value={draft.ceilingPct} label={t('settings.ceiling')} onValue={(n) => set({ ceilingPct: n ?? 0 })} max={100} />
        </Field>
        <Field label={t('settings.warningMargin')} help={t('settings.warningMargin.help')} error={err('warningMarginPts')}>
          <NumberField
            value={draft.warningMarginPts}
            label={t('settings.warningMargin')}
            onValue={(n) => set({ warningMarginPts: n ?? 0 })}
            max={100}
          />
        </Field>
      </section>

      <section className="card" data-tour="planning" aria-labelledby="set-planning">
        <h2 id="set-planning">{t('settings.group.planning')}</h2>
        <Field label={t('settings.rounding')}>
          <select
            value={String(draft.roundingIncrement)}
            onChange={(e) => set({ roundingIncrement: Number(e.target.value) })}
            aria-label={t('settings.rounding')}
          >
            {ROUNDING_OPTIONS.map((o) => (
              <option key={o} value={String(o)}>
                {t('settings.rounding.option', { hours: fmt.num(o) })}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('settings.forecastWeeks')} error={err('forecastWeeks')}>
          <NumberField
            value={draft.forecastWeeks}
            label={t('settings.forecastWeeks')}
            onValue={(n) => set({ forecastWeeks: n ?? 0 })}
            min={1}
            max={52}
          />
        </Field>
        {am && pm && (
          <>
            <Field label={t('settings.cutoff')} help={t('settings.cutoff.help')}>
              <select
                value={pm.startHour}
                aria-label={t('settings.cutoff')}
                onChange={(e) =>
                  set({ blocks: draft.blocks.map((b) => (b.id === pm.id ? { ...b, startHour: Number(e.target.value) } : b)) })
                }
              >
                {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>
                    {fmt.hourOfDay(h)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('settings.defaultSplit')} error={err(`split.${am.id}`)}>
              <div className="split-inputs">
                <label className="split-part">
                  <span className="split-name">{t('settings.defaultSplit.am')}</span>
                  <NumberField
                    value={draft.defaultSplitPct[am.id] ?? 0}
                    label={t('settings.defaultSplit.am')}
                    max={100}
                    onValue={(n) => {
                      const v = n ?? 0;
                      set({ defaultSplitPct: { ...draft.defaultSplitPct, [am.id]: v, [pm.id]: Math.round((100 - v) * 10) / 10 } });
                    }}
                  />
                </label>
                <span className="split-part split-rest">
                  {t('settings.defaultSplit.pm')}: {fmt.num(draft.defaultSplitPct[pm.id] ?? 0)}
                </span>
              </div>
            </Field>
          </>
        )}
      </section>

      <section className="card" aria-labelledby="set-sections">
        <h2 id="set-sections">{t('settings.group.sections')}</h2>
        <p className="muted">{t('settings.sections.help')}</p>
        <p className={`notice ${diff === 0 ? 'notice-ok' : 'notice-warn'}`} role="status" data-tour="sum">
          {t('settings.sum', { sum: fmt.pct(sum), target: fmt.pct(draft.coreTargetPct) })}{' '}
          {diff === 0
            ? t('settings.sum.match')
            : t(diff > 0 ? 'settings.sum.above' : 'settings.sum.below', { diff: fmt.num(Math.abs(diff)) })}
        </p>
        <ol className="sections-list">
          {draft.sections.map((s, i) => {
            const label = name(s.name) || t('settings.section.newName');
            return (
              <li key={s.id} className="section-item" data-tour={i === 0 ? 'section' : undefined}>
                <div className="section-head">
                  <strong>{label}</strong>
                  {s.placeholder && (
                    <span className="badge badge-placeholder" title={t('settings.section.placeholderHelp')}>
                      {t('settings.section.placeholder')}
                    </span>
                  )}
                  <span className="section-move">
                    <button
                      type="button"
                      className="btn btn-icon btn-small"
                      disabled={i === 0}
                      aria-label={t('settings.section.moveUp', { name: label })}
                      onClick={() => move(i, -1)}
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon btn-small"
                      disabled={i === draft.sections.length - 1}
                      aria-label={t('settings.section.moveDown', { name: label })}
                      onClick={() => move(i, 1)}
                    >
                      ▼
                    </button>
                  </span>
                </div>
                {s.placeholder && <p className="muted small">{t('settings.section.placeholderHelp')}</p>}
                <div className="form-row">
                  <Field label={t('settings.section.nameEn')} error={err(`section.${s.id}.name`)}>
                    <input
                      type="text"
                      aria-label={`${label}: ${t('settings.section.nameEn')}`}
                      value={s.name.en}
                      onChange={(e) => setSection(s.id, { name: { ...s.name, en: e.target.value } })}
                    />
                  </Field>
                  <Field label={t('settings.section.nameEs')}>
                    <input
                      type="text"
                      lang="es"
                      aria-label={`${label}: ${t('settings.section.nameEs')}`}
                      value={s.name.es}
                      onChange={(e) => setSection(s.id, { name: { ...s.name, es: e.target.value } })}
                    />
                  </Field>
                  <Field label={t('settings.section.pct')} error={err(`section.${s.id}.pct`)}>
                    <NumberField
                      value={s.pctOfSales}
                      label={`${label}: ${t('settings.section.pct')}`}
                      max={100}
                      onValue={(n) => setSection(s.id, { pctOfSales: n ?? 0, placeholder: false })}
                    />
                  </Field>
                </div>
                <button
                  type="button"
                  className="btn btn-small btn-danger-outline"
                  aria-label={t('settings.section.remove', { name: label })}
                  disabled={draft.sections.length <= 1}
                  title={draft.sections.length <= 1 ? t('settings.section.atLeastOne') : undefined}
                  onClick={async () => {
                    const ok = await confirm({
                      message: t('settings.section.remove.confirm', { name: label }),
                      confirmLabel: t('common.delete'),
                      danger: true,
                    });
                    if (ok) set({ sections: draft.sections.filter((x) => x.id !== s.id) });
                  }}
                >
                  {t('common.delete')}
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="btn btn-primary-outline"
          data-tour="add-section"
          onClick={() =>
            set({
              sections: [
                ...draft.sections,
                {
                  id: newSectionId(),
                  name: { en: t('settings.section.newName'), es: t('settings.section.newName') },
                  pctOfSales: 0,
                  placeholder: false,
                },
              ],
            })
          }
        >
          + {t('settings.section.add')}
        </button>
      </section>

      <section className="card actions">
        <button
          type="button"
          className="btn btn-danger-outline"
          onClick={async () => {
            const ok = await confirm({
              message: t('settings.restoreDefaults.confirm'),
              confirmLabel: t('settings.restoreDefaults'),
              danger: true,
            });
            if (ok) {
              setDraft(defaultSettings());
              toast(t('settings.restoreDefaults.done'));
            }
          }}
        >
          {t('settings.restoreDefaults')}
        </button>
      </section>

      <section className="card actions sticky-actions" data-tour="save-settings">
        {dirty && <span className="badge badge-status-changed">{t('settings.unsaved')}</span>}
        <button
          type="button"
          className="btn btn-primary btn-big"
          disabled={!dirty}
          onClick={async () => {
            if (Object.keys(problems).length > 0) {
              toast(t('settings.invalid'), 'error');
              return;
            }
            await saveSettings(draft);
            toast(t('settings.saved'));
          }}
        >
          {t('settings.save')}
        </button>
        <button type="button" className="btn" disabled={!dirty} onClick={() => setDraft(structuredClone(settings))}>
          {t('settings.discard')}
        </button>
      </section>
    </div>
  );
}

function Field({
  label,
  help,
  error,
  warning,
  children,
}: {
  label: string;
  help?: string;
  error?: string | null;
  warning?: string | null;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {help && <span className="field-help">{help}</span>}
      {error && <p className="field-error">{error}</p>}
      {warning && <p className="field-warn">{warning}</p>}
    </div>
  );
}
