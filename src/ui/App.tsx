import { useState } from 'react';
import { useI18n, type MessageKey } from '../i18n';
import { useAppData } from './AppData';
import { LangToggle } from './common/LangToggle';
import { PlanSessionProvider } from './plan/session';
import { PlanPage } from './plan/PlanPage';
import { HistoryPage } from './history/HistoryPage';
import { SettingsPage } from './settings/SettingsPage';
import { useRoute, type Route } from './routes';
import { Tour } from './tutorial/Tour';
import { TutorialInvite } from './tutorial/TutorialInvite';

const ROUTES: { id: Route; label: MessageKey }[] = [
  { id: 'plan', label: 'nav.plan' },
  { id: 'history', label: 'nav.history' },
  { id: 'settings', label: 'nav.settings' },
];

interface Props {
  /** False while the tutorial's practice copy of the app is on top of this one. */
  active: boolean;
  onStartTutorial?(): void;
  /** Given only to the practice copy: leave the tutorial. */
  onExitTutorial?(): void;
}

export function App({ active, onStartTutorial, onExitTutorial }: Props) {
  const { t } = useI18n();
  const { practice } = useAppData();
  const route = useRoute(active);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  return (
    <PlanSessionProvider>
      <div ref={setRoot} className="app-root">
        <header className="app-header no-print">
          {practice && <p className="practice-banner">{t('tour.practiceBanner')}</p>}
          <div className="header-top">
            <span className="app-title">{t('app.title')}</span>
            <div className="header-tools">
              {onStartTutorial && (
                <button type="button" className="btn btn-small tutorial-btn" onClick={onStartTutorial}>
                  <span aria-hidden="true">?</span>
                  <span className="tutorial-btn-text">{t('tour.button')}</span>
                </button>
              )}
              <div data-tour="lang">
                <LangToggle />
              </div>
            </div>
          </div>
          <nav className="app-nav" data-tour="nav">
            {ROUTES.map((r) => (
              <a key={r.id} href={`#/${r.id}`} aria-current={route === r.id ? 'page' : undefined}>
                {t(r.label)}
              </a>
            ))}
          </nav>
        </header>
        <main className={`app-main route-${route}`}>
          {onStartTutorial && <TutorialInvite onStart={onStartTutorial} />}
          {route === 'plan' && <PlanPage />}
          {route === 'history' && <HistoryPage />}
          {route === 'settings' && <SettingsPage />}
        </main>
      </div>
      {onExitTutorial && root && <Tour root={root} route={route} onExit={onExitTutorial} />}
    </PlanSessionProvider>
  );
}
