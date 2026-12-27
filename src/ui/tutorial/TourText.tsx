import { Fragment } from 'react';
import { useI18n, type MessageKey } from '../../i18n';

/** Tutorial text: \n starts a new paragraph, [[some.key]] becomes that label in bold. */
export function TourText({ k }: { k: MessageKey }) {
  const { t } = useI18n();
  return t(k)
    .split('\n')
    .map((line, i) => (
      <p key={i}>
        <InlineText text={line} />
      </p>
    ));
}

export function InlineText({ text }: { text: string }) {
  const { t } = useI18n();
  // split() with a group puts the [[keys]] at the odd positions.
  return text.split(/\[\[([\w.]+)\]\]/).map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{t(part as MessageKey)}</strong> : <Fragment key={i}>{part}</Fragment>,
  );
}
