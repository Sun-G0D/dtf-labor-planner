import { useEffect, useState } from 'react';
import type { Lang } from '../model';
import { useI18n, type MessageKey } from '../i18n';
import { PlanSessionProvider } from './plan/session';
import { PlanPage } from './plan/PlanPage';
import { HistoryPage } from './history/HistoryPage';
import { SettingsPage } from './settings/SettingsPage';

type Route = 'plan' | 'history' | 'settings';
const ROUTES: { id: Route; label: MessageKey }[] = [
  { id: 'plan', label: 'nav.plan' },
  { id: 'history', label: 'nav.history' },
  { id: 'settings', label: 'nav.settings' },
];

function readRoute(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h === 'history' || h === 'settings' ? h : 'plan';
}

function useRoute(): Route {
  const [route, setRoute] = useState<Route>(readRoute);
  useEffect(() => {
    const on = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function App() {
  const { t, lang, setLang } = useI18n();
  const route = useRoute();
  return (
    <PlanSessionProvider>
      <header className="app-header no-print">
        <div className="header-top">
          <span className="app-title">{t('app.title')}</span>
          <div className="lang-toggle segmented" role="group" aria-label={t('lang.label')}>
            {(['en', 'es'] as Lang[]).map((l) => (
              <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
                {l.toUpperCase()}
                <span className="sr-only"> {t(l === 'en' ? 'lang.en' : 'lang.es')}</span>
              </button>
            ))}
          </div>
        </div>
        <nav className="app-nav">
          {ROUTES.map((r) => (
            <a key={r.id} href={`#/${r.id}`} aria-current={route === r.id ? 'page' : undefined}>
              {t(r.label)}
            </a>
          ))}
        </nav>
      </header>
      <main className={`app-main route-${route}`}>
        {route === 'plan' && <PlanPage />}
        {route === 'history' && <HistoryPage />}
        {route === 'settings' && <SettingsPage />}
      </main>
    </PlanSessionProvider>
  );
}
