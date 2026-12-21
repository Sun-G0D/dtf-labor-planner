import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider, useI18n } from './i18n';
import { openIdbStorage, type AppStorage } from './storage';
import { AppDataProvider } from './ui/AppData';
import { ConfirmProvider } from './ui/common/Confirm';
import { ToastProvider } from './ui/common/Toast';
import { App } from './ui/App';
import './ui/styles.css';

function Root() {
  const { t } = useI18n();
  const [storage, setStorage] = useState<AppStorage | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    openIdbStorage().then(setStorage, (e: unknown) => setError(String(e)));
  }, []);
  if (error) return <p className="boot-message">{t('common.error', { message: error })}</p>;
  const loading = <p className="boot-message">{t('common.loading')}</p>;
  if (!storage) return loading;
  return (
    <AppDataProvider storage={storage} fallback={loading}>
      <App />
    </AppDataProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Root />
        </ConfirmProvider>
      </ToastProvider>
    </I18nProvider>
  </StrictMode>,
);
