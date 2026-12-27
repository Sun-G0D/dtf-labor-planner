import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import type { AppStorage } from '../../storage';
import { App } from '../App';
import { AppDataProvider } from '../AppData';
import { useToast } from '../common/Toast';
import { readRoute, replaceRoute, type Route } from '../routes';
import { openPractice } from './practice';
import { saveProgress } from './progress';

/**
 * The app, plus the tutorial's practice copy of it when that's running. The
 * real one is only hidden meanwhile, never closed, so unsaved work in it is
 * still there afterwards.
 */
export function TutorialHost({ storage, loading }: { storage: AppStorage; loading: ReactNode }) {
  const { t } = useI18n();
  const toast = useToast();
  const [practice, setPractice] = useState<AppStorage | null>(null);
  const returnTo = useRef<{ route: Route; scrollY: number }>({ route: 'plan', scrollY: 0 });
  const starting = useRef(false);

  const start = useCallback(async () => {
    if (starting.current) return;
    starting.current = true;
    try {
      const opened = await openPractice(await storage.getSettings());
      returnTo.current = { route: readRoute(), scrollY: window.scrollY };
      saveProgress({ seen: true });
      setPractice(opened);
    } catch (e) {
      toast(t('common.error', { message: String(e) }), 'error');
    } finally {
      starting.current = false;
    }
  }, [storage, t, toast]);

  const exit = useCallback(() => {
    const { route, scrollY } = returnTo.current;
    replaceRoute(route);
    setPractice(null);
    // After the real screen is showing again (and after the route change scrolled to the top).
    setTimeout(() => window.scrollTo(0, scrollY), 50);
    toast(t('tour.exitToast'));
  }, [t, toast]);

  return (
    <>
      <div hidden={practice !== null}>
        <AppDataProvider storage={storage} fallback={loading}>
          <App active={practice === null} onStartTutorial={() => void start()} />
        </AppDataProvider>
      </div>
      {practice && (
        <AppDataProvider storage={practice} practice fallback={loading}>
          <App active onExitTutorial={exit} />
        </AppDataProvider>
      )}
    </>
  );
}
