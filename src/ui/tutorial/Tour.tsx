import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n, type MessageKey } from '../../i18n';
import { useAppData } from '../AppData';
import { LangToggle } from '../common/LangToggle';
import { usePlanSession } from '../plan/session';
import { replaceRoute, type Route } from '../routes';
import { NARROW, placeCard, union, visiblePart, type Box } from './placement';
import { practiceFile } from './practice';
import { loadProgress, saveProgress } from './progress';
import { CHAPTERS, firstStepOf, stepIndex, STEPS, type TourData } from './steps';
import { InlineText, TourText } from './TourText';

type Position = 'menu' | 'end' | number;

interface Layout {
  hole: Box | null;
  card: { left: number; top: number };
  screen: { width: number; height: number };
}

/**
 * The tutorial: dims the practice app except for the part being explained, and
 * shows a card next to it. Only the lit part can be pressed.
 */
export function Tour({ root, route, onExit }: { root: HTMLElement; route: Route; onExit(): void }) {
  const { t } = useI18n();
  const { settings, daily, imports } = useAppData();
  const { plan, status, update } = usePlanSession();
  const now: TourData = { plan, planSaved: status === 'saved', settings, daily, imports };

  const [progress, setProgress] = useState(loadProgress);
  const [at, setAt] = useState<Position>('menu');
  const [start, setStart] = useState<TourData>(now);
  const [asked, setAsked] = useState(false);
  const [seenDone, setSeenDone] = useState(false);
  /** On phones: only the task is shown, so the card doesn't cover what the person is working on. */
  const [folded, setFolded] = useState(false);
  const [layout, setLayout] = useState<Layout | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const needsScroll = useRef(false);

  const step = typeof at === 'number' ? STEPS[at]! : null;
  const lost = step !== null && route !== step.route;
  const task = asked ? step?.task : undefined;
  const done = seenDone || (typeof task === 'function' && task(now, start));
  // Once done, a task stays done even if the person changes things back.
  if (done && !seenDone) setSeenDone(true);

  function go(to: Position) {
    root.querySelector<HTMLButtonElement>('.meter-toggle[aria-expanded="true"]')?.click();
    if (typeof to === 'number') {
      const next = STEPS[to]!;
      const prepared = next.before ? next.before(plan) : plan;
      if (prepared !== plan) update(() => prepared);
      setStart({ ...now, plan: prepared });
      setAsked(!!next.task && (!next.taskIf || root.querySelector(next.taskIf) !== null));
      setProgress(saveProgress({ resume: next.id }));
      replaceRoute(next.route);
      needsScroll.current = true;
    }
    setSeenDone(false);
    setFolded(false);
    setAt(to);
  }

  function next() {
    if (!step || typeof at !== 'number') return;
    const following = STEPS[at + 1];
    if (following?.chapter !== step.chapter && !progress.chaptersDone.includes(step.chapter)) {
      setProgress(saveProgress({ chaptersDone: [...progress.chaptersDone, step.chapter] }));
    }
    if (following) go(at + 1);
    else {
      setProgress(saveProgress({ resume: null }));
      go('end');
    }
  }

  // Follow the lit part every frame: it moves with scrolling, typing, language and screen size.
  const target = step && !lost ? step.target : null;
  const showMeter = !!step?.showMeter;
  const doneSelector = typeof task === 'string' ? task : null;
  useLayoutEffect(() => {
    let frame = 0;
    const measure = () => {
      const screen = { width: document.documentElement.clientWidth, height: window.innerHeight };
      let hole: Box | null = null;
      if (target) {
        const els = [...root.querySelectorAll<HTMLElement>(`[data-tour~="${target}"]`)];
        if (els.length > 0 && needsScroll.current) {
          needsScroll.current = false;
          bringIntoView(els[0]!, root, screen.height);
        }
        const box = union(els.map((e) => e.getBoundingClientRect()));
        hole = box && visiblePart(box, screen);
      }
      const size = card.current?.getBoundingClientRect() ?? { width: 0, height: 0 };
      // On a phone there's no room for the form, the card and the meter: show the meter once there's something to see.
      const keepMeter = showMeter && (done || screen.width >= NARROW);
      const reserved = keepMeter ? (root.querySelector<HTMLElement>('.meter')?.offsetHeight ?? 0) : 0;
      const next: Layout = { hole, card: placeCard(hole, size, screen, reserved), screen };
      setLayout((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      if (doneSelector && root.querySelector(doneSelector)) setSeenDone(true);
    };
    const loop = () => {
      measure();
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [root, at, target, showMeter, done, doneSelector]);

  // While only explaining, the app itself can't be used from the keyboard either.
  const locked = !step || !!step.lookOnly || lost;
  useEffect(() => {
    root.inert = locked;
    root.dataset.tourMeter = String(showMeter);
  }, [root, locked, showMeter]);
  useEffect(() => {
    root.classList.add('in-tour'); // room to scroll the last items above the card
    const fold = () => setFolded(true);
    root.addEventListener('click', fold);
    return () => {
      root.classList.remove('in-tour');
      root.removeEventListener('click', fold);
    };
  }, [root]);

  // Each new card is read out by screen readers.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [at]);

  function importPracticeFile() {
    const input = root.querySelector<HTMLInputElement>('[data-tour="import"] input[type="file"]');
    if (!input) return;
    setFolded(true);
    // Hand the file to the real file button, so exactly the real import runs.
    const dt = new DataTransfer();
    dt.items.add(practiceFile());
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const hole = layout?.hole ?? null;
  const resumeAt = progress.resume ? stepIndex(progress.resume) : -1;

  return (
    <div className="tour no-print">
      <div className="tour-dim" style={hole && layout ? { clipPath: cutOut(hole, layout.screen) } : undefined} />
      {hole && (
        <div
          className="tour-ring"
          style={{ left: hole.left, top: hole.top, width: hole.right - hole.left, height: hole.bottom - hole.top }}
        />
      )}

      <div
        ref={card}
        className={`tour-card${step ? '' : ' tour-card-big'}${folded ? ' is-folded' : ''}`}
        role="dialog"
        aria-labelledby="tour-title"
        style={layout ? { left: layout.card.left, top: layout.card.top } : { visibility: 'hidden' }}
      >
        <div className="tour-top">
          <span className="tour-where">
            {step && typeof at === 'number' && (
              <>
                <strong>{t(`tour.chapter.${step.chapter}` as MessageKey)}</strong>
                <span className="muted">{t('tour.stepOf', { step: at + 1, total: STEPS.length })}</span>
              </>
            )}
          </span>
          {step && <LangToggle />}
          {step && (
            <button
              type="button"
              className="btn btn-icon btn-small tour-fold"
              aria-expanded={!folded}
              aria-label={t(folded ? 'tour.showText' : 'tour.hideText')}
              title={t(folded ? 'tour.showText' : 'tour.hideText')}
              onClick={() => setFolded((f) => !f)}
            >
              {folded ? '▴' : '▾'}
            </button>
          )}
          <button type="button" className="btn btn-icon btn-small" aria-label={t('tour.exit')} title={t('tour.exit')} onClick={onExit}>
            ✕
          </button>
        </div>
        {typeof at === 'number' && (
          <div className="tour-progress" aria-hidden="true">
            <div style={{ width: `${((at + 1) / STEPS.length) * 100}%` }} />
          </div>
        )}

        {at === 'menu' && (
          <>
            <h2 id="tour-title" ref={heading} tabIndex={-1}>
              {t('tour.menu.title')}
            </h2>
            <p className="tour-lang-label">{t('tour.menu.language')}</p>
            <LangToggle full />
            <p className="spaced">{t('tour.menu.intro')}</p>
            <div className="tour-menu-start">
              {resumeAt > 0 && (
                <button type="button" className="btn btn-primary btn-big" onClick={() => go(resumeAt)}>
                  {t('tour.menu.continue', { step: resumeAt + 1 })}
                </button>
              )}
              <button type="button" className={`btn ${resumeAt > 0 ? '' : 'btn-primary btn-big'}`} onClick={() => go(0)}>
                {t('tour.menu.start')}
              </button>
            </div>
            <p className="tour-lang-label">{t('tour.menu.chapters')}</p>
            <ol className="tour-chapters">
              {CHAPTERS.map((c, i) => (
                <li key={c}>
                  <button type="button" className="btn" onClick={() => go(firstStepOf(c))}>
                    <span>
                      {i + 1}. {t(`tour.chapter.${c}` as MessageKey)}
                    </span>
                    <span className="muted small">
                      {progress.chaptersDone.includes(c) && `✓ ${t('tour.menu.done')} · `}
                      {t('tour.menu.steps', { count: STEPS.filter((s) => s.chapter === c).length })}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}

        {step && typeof at === 'number' && (
          <>
            <div className="tour-body">
              <h2 id="tour-title" ref={heading} tabIndex={-1}>
                {t(`tour.step.${step.id}.title`)}
              </h2>
              {lost ? (
                <p>
                  {t('tour.lost')}{' '}
                  <button type="button" className="link-btn" onClick={() => go(at)}>
                    {t('tour.return')}
                  </button>
                </p>
              ) : (
                <>
                  <div className="tour-text">
                    <TourText k={`tour.step.${step.id}.body`} />
                  </div>
                  {step.legend && (
                    <ul className="tour-legend">
                      {(['ok', 'close', 'over'] as const).map((s) => (
                        <li key={s}>
                          <span className={`status-pill status-${s}`}>
                            <span className="status-dot" aria-hidden="true" />
                            {t(`meter.status.${s}`)}
                          </span>
                          {t(`tour.step.meter.legend.${s}`)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {task && (
                    <div className={`tour-task${done ? ' is-done' : ''}`} role="status">
                      {done ? (
                        <strong>✓ {t('tour.taskDone')}</strong>
                      ) : (
                        <>
                          <strong>{t('tour.try')}:</strong> <InlineText text={t(`tour.step.${step.id}.task` as MessageKey)} />
                        </>
                      )}
                    </div>
                  )}
                  {step.practiceFile && !done && (
                    <button type="button" className="btn btn-primary" onClick={importPracticeFile}>
                      {t('tour.usePracticeFile')}
                    </button>
                  )}
                </>
              )}
            </div>
            <div className="tour-buttons">
              <button type="button" className="link-btn tour-to-menu" onClick={() => go('menu')}>
                {t('tour.chapters')}
              </button>
              <button type="button" className="btn" disabled={at === 0} onClick={() => go(at - 1)}>
                {t('tour.back')}
              </button>
              <button type="button" className={`btn ${task && !done ? '' : 'btn-primary'}`} onClick={next}>
                {t(task && !done ? 'tour.skip' : at === STEPS.length - 1 ? 'tour.finish' : 'tour.next')}
              </button>
            </div>
          </>
        )}

        {at === 'end' && (
          <>
            <h2 id="tour-title" ref={heading} tabIndex={-1}>
              {t('tour.end.title')}
            </h2>
            <p>{t('tour.end.body')}</p>
            <ol>
              {(['tour.end.todo1', 'tour.end.todo2', 'tour.end.todo3', 'tour.end.todo4'] as const).map((k) => (
                <li key={k}>
                  <InlineText text={t(k)} />
                </li>
              ))}
            </ol>
            <p className="muted">{t('tour.end.again')}</p>
            <div className="tour-buttons">
              <button type="button" className="link-btn tour-to-menu" onClick={() => go('menu')}>
                {t('tour.chapters')}
              </button>
              <button type="button" className="btn btn-primary btn-big" onClick={onExit}>
                {t('tour.finish')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Scroll so the element starts just under the header. Pinned parts are only scrolled to if off screen. */
function bringIntoView(el: HTMLElement, root: HTMLElement, screenHeight: number) {
  const box = el.getBoundingClientRect();
  if (el.closest('.app-header, .meter, .sticky-actions')) {
    if (box.top < 0 || box.bottom > screenHeight) el.scrollIntoView({ block: 'center' });
    return;
  }
  const header = root.querySelector<HTMLElement>('.app-header')?.offsetHeight ?? 0;
  window.scrollTo(0, window.scrollY + box.top - header - 16);
}

/** The whole screen minus the lit box. Clicks go through the hole too. */
function cutOut(b: Box, s: { width: number; height: number }): string {
  return `path(evenodd, "M0 0H${s.width}V${s.height}H0Z M${b.left} ${b.top}H${b.right}V${b.bottom}H${b.left}Z")`;
}
