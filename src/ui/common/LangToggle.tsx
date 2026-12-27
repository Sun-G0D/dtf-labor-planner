import type { Lang } from '../../model';
import { useI18n } from '../../i18n';

/** EN | ES. With `full`, shows the languages' whole names. */
export function LangToggle({ full }: { full?: boolean }) {
  const { t, lang, setLang } = useI18n();
  return (
    <div className="lang-toggle segmented" role="group" aria-label={t('lang.label')}>
      {(['en', 'es'] as Lang[]).map((l) => {
        const label = t(l === 'en' ? 'lang.en' : 'lang.es');
        return (
          <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
            {full ? (
              label
            ) : (
              <>
                {l.toUpperCase()}
                <span className="sr-only"> {label}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
