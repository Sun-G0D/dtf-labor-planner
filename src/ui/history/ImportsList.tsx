import { useI18n } from '../../i18n';
import { useAppData } from '../AppData';

export function ImportsList() {
  const { t, fmt } = useI18n();
  const { imports } = useAppData();
  return (
    <section className="card" data-tour="imports" aria-labelledby="imports-title">
      <h2 id="imports-title">{t('history.imports.title')}</h2>
      {imports.length === 0 ? (
        <p className="muted">{t('history.imports.empty')}</p>
      ) : (
        <ul className="imports-list">
          {imports.map((i) => (
            <li key={i.id}>
              <strong className="file-name">{i.fileName}</strong>
              <div className="muted">
                {t('history.imports.row', {
                  from: fmt.dateMedium(i.dateFrom),
                  to: fmt.dateMedium(i.dateTo),
                  days: i.dayCount,
                  when: fmt.timestamp(i.importedAt),
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
