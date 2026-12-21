import type { ExtraEntry, ISODate, WeekPlan } from '../model';

// Every edit returns a NEW plan and changes only what it names.
// Editing a cell never changes any other cell.

export function setCell(plan: WeekPlan, key: string, hours: number): WeekPlan {
  return { ...plan, cellOverrides: { ...plan.cellOverrides, [key]: hours } };
}

/** Reset one cell to its suggested value. */
export function resetCell(plan: WeekPlan, key: string): WeekPlan {
  if (!(key in plan.cellOverrides)) return plan;
  const cellOverrides = { ...plan.cellOverrides };
  delete cellOverrides[key];
  return { ...plan, cellOverrides };
}

/** Reset every hours cell on one day to its suggested value. Sales, split and extras are kept. */
export function resetDay(plan: WeekPlan, date: ISODate): WeekPlan {
  const cellOverrides = Object.fromEntries(
    Object.entries(plan.cellOverrides).filter(([k]) => k.split('|')[1] !== date),
  );
  return { ...plan, cellOverrides };
}

/** Reset every hours cell in the week to its suggested value. Sales, splits and extras are kept. */
export function resetWeek(plan: WeekPlan): WeekPlan {
  return { ...plan, cellOverrides: {} };
}

/** Set (or with `undefined`, clear) the manager's own sales number for a day. */
export function setDaySales(plan: WeekPlan, date: ISODate, sales: number | undefined): WeekPlan {
  return {
    ...plan,
    days: plan.days.map((d) => {
      if (d.date !== date) return d;
      const next = { ...d };
      if (sales === undefined) delete next.salesOverride;
      else next.salesOverride = sales;
      return next;
    }),
  };
}

/** Set (or with `undefined`, clear) the manager's own block split for a day. */
export function setDaySplit(
  plan: WeekPlan,
  date: ISODate,
  pct: Record<string, number> | undefined,
): WeekPlan {
  return {
    ...plan,
    days: plan.days.map((d) => {
      if (d.date !== date) return d;
      const next = { ...d };
      if (pct === undefined) delete next.splitOverridePct;
      else next.splitOverridePct = { ...pct };
      return next;
    }),
  };
}

export function addExtra(plan: WeekPlan, entry: ExtraEntry): WeekPlan {
  return { ...plan, extras: [...plan.extras, entry] };
}

export function updateExtra(plan: WeekPlan, entry: ExtraEntry): WeekPlan {
  return { ...plan, extras: plan.extras.map((e) => (e.id === entry.id ? entry : e)) };
}

export function removeExtra(plan: WeekPlan, id: string): WeekPlan {
  return { ...plan, extras: plan.extras.filter((e) => e.id !== id) };
}
