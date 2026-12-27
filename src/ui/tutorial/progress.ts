import type { ChapterId, TourStepId } from './steps';

// How far this person got in the tutorial, remembered on this device (like the language).
const KEY = 'dtf-labor-planner.tutorial';

export interface TutorialProgress {
  /** Started once, or said "not now": don't show the invitation again. */
  seen: boolean;
  /** The step to continue from, if they stopped partway. */
  resume: TourStepId | null;
  chaptersDone: ChapterId[];
}

const NONE: TutorialProgress = { seen: false, resume: null, chaptersDone: [] };

export function loadProgress(): TutorialProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<TutorialProgress> | null;
    return { ...NONE, ...saved };
  } catch {
    return NONE;
  }
}

export function saveProgress(patch: Partial<TutorialProgress>): TutorialProgress {
  const next = { ...loadProgress(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: the tutorial still works, it just isn't remembered */
  }
  return next;
}
