import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ISODate, WeekPlan } from '../../model';
import { newWeekPlan, refreshSuggestions } from '../../calc/plan';
import { nextMonday, todayLocal } from '../../calc/dates';
import { useAppData } from '../AppData';
import { useConfirm } from '../common/Confirm';
import { useI18n } from '../../i18n';
import { useToast } from '../common/Toast';

// The week plan being worked on. It lives above the screens, so switching to
// Sales history or Settings and back never loses unsaved work.

interface Session {
  plan: WeekPlan;
  /** JSON of the plan as last saved/opened, to tell whether there are unsaved changes. */
  baseline: string;
  isSaved: boolean;
}

export type PlanStatus = 'new' | 'saved' | 'changed';

interface PlanSessionValue {
  plan: WeekPlan;
  status: PlanStatus;
  dirty: boolean;
  isSaved: boolean;
  /** Apply an edit (a function from the calc/planEdits module). */
  update(edit: (p: WeekPlan) => WeekPlan): void;
  /** Open another week (asks first if there are unsaved changes). */
  openWeek(weekStart: ISODate): Promise<void>;
  save(): Promise<void>;
  deleteSaved(): Promise<void>;
  /** True when current settings or sales history would change the suggestions. */
  needsRefresh: boolean;
  refresh(): void;
}

const Ctx = createContext<PlanSessionValue | null>(null);

export function PlanSessionProvider({ children }: { children: ReactNode }) {
  const { storage, practice, settings, dailyHistory, hourlyHistory, reloadPlans } = useAppData();
  const confirm = useConfirm();
  const toast = useToast();
  const { t, fmt } = useI18n();

  const fresh = useCallback(
    (weekStart: ISODate): Session => {
      const plan = newWeekPlan(weekStart, settings, dailyHistory, hourlyHistory, new Date().toISOString());
      return { plan, baseline: JSON.stringify(plan), isSaved: false };
    },
    [settings, dailyHistory, hourlyHistory],
  );

  const [session, setSession] = useState<Session | null>(null);
  const dirty = session ? JSON.stringify(session.plan) !== session.baseline : false;

  const load = useCallback(
    async (weekStart: ISODate) => {
      const saved = await storage.getPlan(weekStart);
      setSession(saved ? { plan: saved, baseline: JSON.stringify(saved), isSaved: true } : fresh(weekStart));
    },
    [storage, fresh],
  );

  // First visit: the next Monday's week.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load(nextMonday(todayLocal()));
  }, [load]);

  // An unsaved plan nobody has touched simply follows new settings / imported sales.
  useEffect(() => {
    setSession((s) => (s && !s.isSaved && JSON.stringify(s.plan) === s.baseline ? fresh(s.plan.weekStart) : s));
  }, [fresh]);

  // Warn before closing the tab with unsaved changes (not for the tutorial's made-up plan).
  useEffect(() => {
    if (!dirty || practice) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty, practice]);

  const refreshed = useMemo(
    () => (session ? refreshSuggestions(session.plan, settings, dailyHistory, hourlyHistory) : null),
    [session, settings, dailyHistory, hourlyHistory],
  );
  const needsRefresh = !!session && !!refreshed && JSON.stringify(refreshed) !== JSON.stringify(session.plan);

  const value = useMemo<PlanSessionValue | null>(() => {
    if (!session) return null;
    const { plan } = session;
    return {
      plan,
      dirty,
      isSaved: session.isSaved,
      status: dirty ? 'changed' : session.isSaved ? 'saved' : 'new',
      update: (edit) => setSession((s) => (s ? { ...s, plan: edit(s.plan) } : s)),
      async openWeek(weekStart) {
        if (weekStart === plan.weekStart) return;
        if (dirty) {
          const ok = await confirm({
            message: t('plan.leave.confirm'),
            confirmLabel: t('plan.leave.yes'),
            cancelLabel: t('plan.leave.no'),
            danger: true,
          });
          if (!ok) return;
        }
        await load(weekStart);
      },
      async save() {
        const existing = await storage.getPlan(plan.weekStart);
        if (existing && existing.createdAt !== plan.createdAt) {
          const ok = await confirm({
            message: t('plan.overwrite.confirm', { date: fmt.dateMedium(plan.weekStart) }),
            confirmLabel: t('plan.overwrite.yes'),
            danger: true,
          });
          if (!ok) return;
        }
        const toSave: WeekPlan = { ...plan, updatedAt: new Date().toISOString() };
        await storage.savePlan(toSave);
        setSession({ plan: toSave, baseline: JSON.stringify(toSave), isSaved: true });
        await reloadPlans();
        toast(t('plan.savedToast'));
      },
      async deleteSaved() {
        const ok = await confirm({
          message: t('plan.deletePlan.confirm', { date: fmt.dateMedium(plan.weekStart) }),
          confirmLabel: t('common.delete'),
          danger: true,
        });
        if (!ok) return;
        await storage.deletePlan(plan.weekStart);
        await reloadPlans();
        setSession(fresh(plan.weekStart));
      },
      needsRefresh,
      refresh: () => setSession((s) => (s ? { ...s, plan: refreshSuggestions(s.plan, settings, dailyHistory, hourlyHistory) } : s)),
    };
  }, [session, dirty, needsRefresh, confirm, t, fmt, load, storage, reloadPlans, toast, fresh, settings, dailyHistory, hourlyHistory]);

  if (!value) return null;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlanSession(): PlanSessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePlanSession must be used inside PlanSessionProvider');
  return v;
}
