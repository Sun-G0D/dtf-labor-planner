import { useRef } from 'react';
import { useI18n, type MessageKey } from '../../i18n';
import { useAppData } from '../AppData';
import { useConfirm } from '../common/Confirm';
import { useToast } from '../common/Toast';
import { BackupError, backupFileName, backupToJson, createBackup, parseBackup, restoreBackup } from '../../storage';

/** Download all data as one JSON file, or load such a file back. Nothing is uploaded anywhere. */
export function BackupRestore() {
  const { t, fmt } = useI18n();
  const { storage, reloadAll, practice } = useAppData();
  const confirm = useConfirm();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);

  async function download() {
    // A backup of the tutorial's made-up data could later be restored over real data.
    if (practice) return;
    const now = new Date();
    const json = backupToJson(await createBackup(storage, now.toISOString()));
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName(now);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(t('backup.done', { file: a.download }));
  }

  async function restore(file: File) {
    try {
      const backup = parseBackup(await file.text());
      const ok = await confirm({
        message: t('restore.confirm', { date: fmt.timestamp(backup.exportedAt) }),
        confirmLabel: t('restore.yes'),
        danger: true,
      });
      if (!ok) return;
      await restoreBackup(storage, backup);
      await reloadAll();
      toast(t('restore.done'));
    } catch (e) {
      if (e instanceof BackupError) toast(t(`restore.error.${e.problem}` as MessageKey), 'error');
      else toast(t('common.error', { message: String(e) }), 'error');
    }
  }

  return (
    <section className="card" aria-labelledby="backup-title">
      <h2 id="backup-title">{t('backup.title')}</h2>
      <p className="muted">{t('backup.help')}</p>
      <button type="button" className="btn btn-primary" data-tour="backup" onClick={() => void download()}>
        {t('backup.button')}
      </button>
      <p className="muted spaced">{t('restore.help')}</p>
      <label className="btn file-btn" data-tour="restore">
        {t('restore.button')}
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f && !practice) void restore(f);
          }}
        />
      </label>
    </section>
  );
}
