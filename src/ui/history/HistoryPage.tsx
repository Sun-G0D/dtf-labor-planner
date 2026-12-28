import { SALES_IMPORT_ENABLED } from '../../features';
import { useI18n } from '../../i18n';
import { ImportPanel } from './ImportPanel';
import { ManualEntry } from './ManualEntry';
import { StoredDates } from './StoredDates';
import { ImportsList } from './ImportsList';
import { BackupRestore } from './BackupRestore';

export function HistoryPage() {
  const { t } = useI18n();
  return (
    <div className="history-page">
      <h1>{t('history.title')}</h1>
      <p className="notice notice-info" data-tour="device">{t('history.deviceNote')}</p>
      {SALES_IMPORT_ENABLED && <ImportPanel />}
      <ManualEntry />
      <StoredDates />
      {SALES_IMPORT_ENABLED && <ImportsList />}
      <BackupRestore />
    </div>
  );
}
