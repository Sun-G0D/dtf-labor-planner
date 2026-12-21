import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ISODate, Lang, LocalizedName } from '../model';
import { isoToDate } from '../calc/dates';
import { en, type MessageKey, type Messages } from './en';
import { es } from './es';

export type { MessageKey } from './en';

const MESSAGES: Record<Lang, Messages> = { en, es };
/** es-US keeps money as $1,234.50, which is what the kitchen sees on receipts. */
const LOCALES: Record<Lang, string> = { en: 'en-US', es: 'es-US' };
const STORAGE_KEY = 'dtf-labor-planner.lang';

export type Vars = Record<string, string | number>;

/** Keys that come in ".one" / ".other" pairs, without the suffix, e.g. "plan.missingSales". */
export type PluralBase = MessageKey extends infer K ? (K extends `${infer B}.one` ? B : never) : never;

/** Fill {placeholders} in a message. */
export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  return interpolate(MESSAGES[lang][key], vars);
}

function loadLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    /* storage blocked: fall through */
  }
  return 'en';
}

export interface Formatters {
  money(n: number): string;
  /** Hours: up to 2 decimals, e.g. 6.25 */
  hours(n: number): string;
  /** A percentage given as 9.5 → "9.5%"; `digits` decimals. */
  pct(n: number | null, digits?: number): string;
  /** Plain number with up to 2 decimals. */
  num(n: number): string;
  /** "Mon, Dec 21" */
  dayShort(date: ISODate): string;
  /** "Mon" */
  weekdayShort(date: ISODate): string;
  /** "Monday" */
  weekdayLong(date: ISODate): string;
  /** "Dec 21" */
  dateShort(date: ISODate): string;
  /** "Dec 21, 2026" */
  dateMedium(date: ISODate): string;
  /** "December 2026" */
  monthYear(date: ISODate): string;
  /** Local date + time for an ISO timestamp. */
  timestamp(iso: string): string;
  /** "4:00 PM" for hour 16 */
  hourOfDay(hour: number): string;
}

function makeFormatters(lang: Lang): Formatters {
  const locale = LOCALES[lang];
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
  const hours = new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const pctFmt = (digits: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits });
  const pct1 = pctFmt(1);
  const pct2 = pctFmt(2);
  const utc = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' });
  const dayShort = utc({ weekday: 'short', month: 'short', day: 'numeric' });
  const wdShort = utc({ weekday: 'short' });
  const wdLong = utc({ weekday: 'long' });
  const dShort = utc({ month: 'short', day: 'numeric' });
  const dMed = utc({ year: 'numeric', month: 'short', day: 'numeric' });
  const monthYear = utc({ year: 'numeric', month: 'long' });
  const stamp = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const hourFmt = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  return {
    money: (n) => money.format(n),
    hours: (n) => hours.format(n),
    pct: (n, digits = 2) => (n === null || !Number.isFinite(n) ? '—' : (digits === 1 ? pct1 : digits === 2 ? pct2 : pctFmt(digits)).format(n / 100)),
    num: (n) => num.format(n),
    dayShort: (d) => dayShort.format(isoToDate(d)),
    weekdayShort: (d) => wdShort.format(isoToDate(d)),
    weekdayLong: (d) => wdLong.format(isoToDate(d)),
    dateShort: (d) => dShort.format(isoToDate(d)),
    dateMedium: (d) => dMed.format(isoToDate(d)),
    monthYear: (d) => monthYear.format(isoToDate(d)),
    timestamp: (iso) => stamp.format(new Date(iso)),
    hourOfDay: (h) => hourFmt.format(new Date(Date.UTC(2000, 0, 1, h))),
  };
}

interface I18nValue {
  lang: Lang;
  setLang(lang: Lang): void;
  t(key: MessageKey, vars?: Vars): string;
  /** Pick ".one" or ".other" by count. */
  tPlural(base: PluralBase, count: number, vars?: Vars): string;
  /** A section or block name in the active language (falls back to English). */
  name(n: LocalizedName): string;
  fmt: Formatters;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(loadLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translate(lang, 'app.title');
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const t = (key: MessageKey, vars?: Vars) => translate(lang, key, vars);
    return {
      lang,
      setLang,
      t,
      tPlural: (base, count, vars) =>
        t(`${base}.${count === 1 ? 'one' : 'other'}` as MessageKey, { count, ...vars }),
      name: (n) => (lang === 'es' ? n.es || n.en : n.en || n.es),
      fmt: makeFormatters(lang),
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const v = useContext(I18nContext);
  if (!v) throw new Error('useI18n must be used inside I18nProvider');
  return v;
}
