import { cellKey, computeWeek } from '../../calc/plan';
import { setCell } from '../../calc/planEdits';
import { SALES_IMPORT_ENABLED } from '../../features';
import type { MessageKey } from '../../i18n';
import type { DailySales, ImportRecord, Settings, WeekPlan } from '../../model';
import type { Route } from '../routes';

// The tutorial, in order. Each step points at a part of a real screen marked
// data-tour="<target>" (several parts can share a target; all are lit). Its text is tour.step.<id>.title / .body (and .task) in
// the language files, so adding a step without text fails the build or the tests.

export type ChapterId = 'start' | 'history' | 'plan' | 'settings' | 'backup';
export const CHAPTERS: readonly ChapterId[] = ['start', 'history', 'plan', 'settings', 'backup'];

export type TourStepId = MessageKey extends infer K ? (K extends `tour.step.${infer Id}.title` ? Id : never) : never;

/** What a "try it" task can look at to tell that it's been done. */
export interface TourData {
  plan: WeekPlan;
  planSaved: boolean;
  settings: Settings;
  daily: DailySales[];
  imports: ImportRecord[];
}

export interface TourStep {
  id: TourStepId;
  chapter: ChapterId;
  route: Route;
  target: string;
  /** Explained but not to be pressed now (it would leave the step, print, or download). */
  lookOnly?: boolean;
  /** Keep the budget meter lit, because the step is about its effect. */
  showMeter?: boolean;
  /** Show what each meter status means. */
  legend?: boolean;
  /** About importing sales files: left out while that is switched off (features.ts). */
  importOnly?: boolean;
  /** A button on the card that imports the practice file. */
  practiceFile?: boolean;
  /** Prepare the practice plan, so the step works even if earlier ones were skipped. */
  before?(plan: WeekPlan): WeekPlan;
  /** "Try it": done when the data changed as asked, or when something matching the selector is on screen. */
  task?: ((now: TourData, start: TourData) => boolean) | string;
  /** Only ask for the task if this is on screen when the step starts. */
  taskIf?: string;
}

const typedCellChanged = (now: TourData, start: TourData) =>
  Object.entries(now.plan.cellOverrides).some(([k, v]) => start.plan.cellOverrides[k] !== v);

function withOneEditedCell(plan: WeekPlan): WeekPlan {
  if (computeWeek(plan).editedCount > 0) return plan;
  const cell = computeWeek(plan).days[0]!.cells[0]![0]!;
  return setCell(plan, cellKey(cell.sectionId, cell.date, cell.blockId), cell.suggested + 2);
}

export const ALL_STEPS: readonly TourStep[] = [
  { id: 'nav', chapter: 'start', route: 'plan', target: 'nav', lookOnly: true },
  { id: 'lang', chapter: 'start', route: 'plan', target: 'lang' },

  { id: 'device', chapter: 'history', route: 'history', target: 'device', lookOnly: true },
  {
    id: 'import',
    chapter: 'history',
    route: 'history',
    target: 'import',
    importOnly: true,
    practiceFile: true,
    task: (now, start) => now.imports.length > start.imports.length,
  },
  {
    id: 'manual',
    chapter: 'history',
    route: 'history',
    target: 'manual',
    task: (now, start) => now.daily.some((d) => d.source === 'manual' && !start.daily.some((s) => s.date === d.date && s.source === 'manual' && s.sales === d.sales)),
  },
  { id: 'stored', chapter: 'history', route: 'history', target: 'stored' },
  { id: 'imports', chapter: 'history', route: 'history', target: 'imports', importOnly: true },

  { id: 'week', chapter: 'plan', route: 'plan', target: 'week' },
  { id: 'view', chapter: 'plan', route: 'plan', target: 'view' },
  {
    id: 'sales',
    chapter: 'plan',
    route: 'plan',
    target: 'sales',
    task: (now, start) =>
      now.plan.days.some((d, i) => d.salesOverride !== undefined && d.salesOverride !== start.plan.days[i]!.salesOverride),
  },
  { id: 'hours', chapter: 'plan', route: 'plan', target: 'hours' },
  { id: 'edit', chapter: 'plan', route: 'plan', target: 'hours', task: typedCellChanged },
  {
    id: 'reset',
    chapter: 'plan',
    route: 'plan',
    target: 'hours',
    before: withOneEditedCell,
    task: (now, start) => Object.keys(start.plan.cellOverrides).some((k) => !(k in now.plan.cellOverrides)),
  },
  { id: 'summary', chapter: 'plan', route: 'plan', target: 'summary', task: '[data-tour="summary"][open]' },
  {
    id: 'extras',
    chapter: 'plan',
    route: 'plan',
    target: 'extras',
    showMeter: true,
    task: (now, start) => now.plan.extras.length > start.plan.extras.length,
  },
  { id: 'meter', chapter: 'plan', route: 'plan', target: 'meter', legend: true },
  { id: 'details', chapter: 'plan', route: 'plan', target: 'meter', task: '#meter-details' },
  { id: 'save', chapter: 'plan', route: 'plan', target: 'save', task: (now) => now.planSaved },
  { id: 'saved', chapter: 'plan', route: 'plan', target: 'saved-plans', task: '[data-tour="saved-plans"][open]' },
  { id: 'print', chapter: 'plan', route: 'plan', target: 'print', lookOnly: true },

  { id: 'budget', chapter: 'settings', route: 'settings', target: 'budget' },
  { id: 'planning', chapter: 'settings', route: 'settings', target: 'planning' },
  { id: 'section', chapter: 'settings', route: 'settings', target: 'section', task: '.settings-page .badge-status-changed' },
  { id: 'sum', chapter: 'settings', route: 'settings', target: 'sum', lookOnly: true },
  { id: 'add', chapter: 'settings', route: 'settings', target: 'add-section', lookOnly: true },
  {
    id: 'saveSettings',
    chapter: 'settings',
    route: 'settings',
    target: 'save-settings',
    taskIf: '.settings-page .badge-status-changed',
    task: (now, start) => now.settings !== start.settings,
  },
  { id: 'oldPlans', chapter: 'settings', route: 'settings', target: 'old-plans', lookOnly: true },

  { id: 'backup', chapter: 'backup', route: 'history', target: 'backup', lookOnly: true },
  { id: 'restore', chapter: 'backup', route: 'history', target: 'restore', lookOnly: true },
];

/** The steps people see. */
export const STEPS = ALL_STEPS.filter((s) => SALES_IMPORT_ENABLED || !s.importOnly);

export const stepIndex = (id: TourStepId): number => STEPS.findIndex((s) => s.id === id);
export const firstStepOf = (chapter: ChapterId): number => STEPS.findIndex((s) => s.chapter === chapter);
