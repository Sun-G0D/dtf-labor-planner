import type { ForecastBasis, SplitBasis } from '../../model';
import type { MessageKey, useI18n } from '../../i18n';

type I18n = ReturnType<typeof useI18n>;

/** "avg of 3 Saturdays" / "promedio de 3 sábados" */
export function forecastBasisText(i18n: I18n, basis: ForecastBasis): string {
  if (basis.kind === 'none') return i18n.t('forecast.basis.none');
  const weekdays = i18n.t(`weekday.plural.${basis.weekday}` as MessageKey);
  if (basis.count === 1) {
    return i18n.t('forecast.basis.one', { weekday: i18n.fmt.weekdayLong(basis.dates[0]!) });
  }
  return i18n.tPlural('forecast.basis', basis.count, { weekdays });
}

export function splitBasisText(i18n: I18n, basis: SplitBasis, sampleDate: string): string {
  if (basis.kind === 'default') return i18n.t('split.basis.default');
  const weekdays = i18n.t(`weekday.plural.${basis.weekday}` as MessageKey);
  return i18n.tPlural('split.basis.history', basis.count, {
    weekday: i18n.fmt.weekdayLong(sampleDate),
    weekdays,
  });
}
