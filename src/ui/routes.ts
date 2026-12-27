import { useEffect, useState } from 'react';

export type Route = 'plan' | 'history' | 'settings';

export function readRoute(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h === 'history' || h === 'settings' ? h : 'plan';
}

/** Change screen without adding a step to the browser's Back button. */
export function replaceRoute(route: Route): void {
  if (readRoute() !== route) window.location.replace(`#/${route}`);
}

/** The current screen. While not `active` (the tutorial is on top) it stays on the screen it had. */
export function useRoute(active: boolean): Route {
  const [route, setRoute] = useState<Route>(readRoute);
  useEffect(() => {
    if (!active) return;
    setRoute(readRoute());
    const on = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [active]);
  return route;
}
