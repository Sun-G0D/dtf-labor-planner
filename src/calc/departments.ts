import { roundTo } from './rounding';
import type { ExtraEntry, Section, Settings } from '../model';

// Department change of 2026-12-27: "Restrooms & dishwashing" became two
// departments, and Noodles was added. Browsers that already had saved settings
// or plans are brought along here; new ones get the list in defaults.ts.

export const OLD_COMBINED_ID = 'restrooms-dish';
const OLD_COMBINED_NAME = 'Restrooms & dishwashing';

// PLACEHOLDER percentages, like everything in defaults.ts. Dishwashing + bathrooms
// is the old combined 1.3 %, and wok + noodles is the old wok 2.0 %, so the total stays 9.5 %.
const WOK_PCT_BEFORE = 2.0;
export const DEPARTMENT_PCT = { wok: 1.2, noodles: 0.8, dishwashing: 1.0, bathrooms: 0.3 };

export const noodlesSection = (pctOfSales = DEPARTMENT_PCT.noodles): Section => ({
  id: 'noodles',
  name: { en: 'Noodles', es: 'Fideos' },
  pctOfSales,
  placeholder: true,
});
export const dishwashingSection = (pctOfSales = DEPARTMENT_PCT.dishwashing): Section => ({
  id: 'dishwashing',
  name: { en: 'Dishwashing', es: 'Lavaplatos' },
  pctOfSales,
  placeholder: true,
});
export const bathroomsSection = (pctOfSales = DEPARTMENT_PCT.bathrooms): Section => ({
  id: 'bathrooms',
  name: { en: 'Bathrooms', es: 'Baños' },
  pctOfSales,
  placeholder: true,
});

/**
 * Bring settings saved before the change up to date. The sections' total % never changes:
 *   - the combined section's % is divided between dishwashing and bathrooms;
 *   - noodles takes its share from wok only if wok is still the untouched placeholder,
 *     otherwise it starts at 0 % for the manager to fill in.
 * Settings without the original combined section are returned as they are, so a
 * list the manager already rearranged (or a department they removed later) is left alone.
 */
export function upgradeSections(settings: Settings): Settings {
  const old = settings.sections.find((s) => s.id === OLD_COMBINED_ID);
  if (!old || old.name.en !== OLD_COMBINED_NAME) return settings;

  const share = DEPARTMENT_PCT.dishwashing / (DEPARTMENT_PCT.dishwashing + DEPARTMENT_PCT.bathrooms);
  const dishPct = round2(old.pctOfSales * share);
  const wok = settings.sections.find((s) => s.id === 'wok');
  const wokUntouched = !!wok?.placeholder && wok.pctOfSales === WOK_PCT_BEFORE;
  const hasNoodles = settings.sections.some((s) => /noodle|fideo/i.test(`${s.name.en} ${s.name.es}`));

  const sections = settings.sections.flatMap((s): Section[] => {
    if (s === old) return [dishwashingSection(dishPct), bathroomsSection(round2(old.pctOfSales - dishPct))];
    if (s === wok && wokUntouched && !hasNoodles) return [{ ...s, pctOfSales: DEPARTMENT_PCT.wok }, noodlesSection()];
    return [s];
  });
  if (!hasNoodles && !wokUntouched) sections.push(noodlesSection(0));
  return { ...settings, sections };
}

/**
 * Carry what the manager typed for the combined section over to the two new
 * ones, for a plan being updated to settings that have them. Typed hours are
 * divided so they still add up to the typed number; training/extra entries go
 * to dishwashing.
 */
export function carryOverCombined(
  cellOverrides: Record<string, number>,
  extras: ExtraEntry[],
  settings: Settings,
): { cellOverrides: Record<string, number>; extras: ExtraEntry[] } {
  const dish = settings.sections.find((s) => s.id === 'dishwashing');
  const bath = settings.sections.find((s) => s.id === 'bathrooms');
  if (!dish || !bath || settings.sections.some((s) => s.id === OLD_COMBINED_ID)) return { cellOverrides, extras };

  const sum = dish.pctOfSales + bath.pctOfSales;
  const share = sum > 0 ? dish.pctOfSales / sum : 1;
  const cells: Record<string, number> = {};
  for (const [key, hours] of Object.entries(cellOverrides)) {
    if (!key.startsWith(`${OLD_COMBINED_ID}|`)) {
      cells[key] = hours;
      continue;
    }
    const rest = key.slice(OLD_COMBINED_ID.length);
    const dishHours = Math.min(hours, roundTo(hours * share, settings.roundingIncrement));
    cells[`${dish.id}${rest}`] = dishHours;
    cells[`${bath.id}${rest}`] = round2(hours - dishHours);
  }
  return {
    cellOverrides: cells,
    extras: extras.map((e) => (e.sectionId === OLD_COMBINED_ID ? { ...e, sectionId: dish.id } : e)),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
