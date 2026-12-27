import { useState } from 'react';
import { translate, useI18n } from '../../i18n';
import { useAppData } from '../AppData';
import { loadProgress, saveProgress } from './progress';

/** Shown on an empty app until the person starts the tutorial or says "not now". In both languages. */
export function TutorialInvite({ onStart }: { onStart(): void }) {
  const { t, lang } = useI18n();
  const { daily, plans } = useAppData();
  const [hidden, setHidden] = useState(() => loadProgress().seen);
  if (hidden || daily.length > 0 || plans.length > 0) return null;
  const other = lang === 'en' ? 'es' : 'en';
  return (
    <div className="notice tutorial-invite no-print" role="note">
      <div>
        <p>
          <strong>{t('tour.invite.text')}</strong>
        </p>
        <p lang={other}>{translate(other, 'tour.invite.text')}</p>
      </div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          setHidden(true);
          onStart();
        }}
      >
        {t('tour.invite.start')}
      </button>
      <button
        type="button"
        className="btn"
        onClick={() => {
          saveProgress({ seen: true });
          setHidden(true);
        }}
      >
        {t('tour.invite.dismiss')}
      </button>
    </div>
  );
}
