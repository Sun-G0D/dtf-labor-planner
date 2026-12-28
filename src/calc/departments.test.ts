import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../defaults';
import type { Section, Settings } from '../model';
import { upgradeSections } from './departments';
import { addExtra, setCell } from './planEdits';
import { cellKey, computeWeek, refreshSuggestions } from './plan';
import { planWithSales } from './testHelpers';
import { sectionsTotalPct } from './validateSettings';

const sec = (id: string, en: string, es: string, pctOfSales: number, placeholder = true): Section => ({
  id,
  name: { en, es },
  pctOfSales,
  placeholder,
});

/** The default list as it was before 2026-12-27. */
function oldSettings(edit: (sections: Section[]) => void = () => {}): Settings {
  const sections = [
    sec('wok', 'Wok', 'Wok', 2.0),
    sec('dumplings', 'Dumplings', 'Dumplings', 4.5),
    sec('prep', 'Prep', 'Preparación', 1.2),
    sec('boba', 'Boba', 'Boba', 0.5),
    sec('restrooms-dish', 'Restrooms & dishwashing', 'Baños y lavaplatos', 1.3),
  ];
  edit(sections);
  return { ...defaultSettings(), sections };
}
const pcts = (s: Settings) => Object.fromEntries(s.sections.map((x) => [x.id, x.pctOfSales]));

describe('upgrading saved settings to the new departments', () => {
  it('untouched old defaults become the new defaults', () => {
    expect(upgradeSections(oldSettings())).toEqual(defaultSettings());
  });

  it("keeps the manager's real numbers: the total is unchanged and noodles starts at 0", () => {
    const old = oldSettings((s) => {
      s[0] = { ...s[0]!, pctOfSales: 2.4, placeholder: false };
      s[4] = { ...s[4]!, pctOfSales: 2.0, placeholder: false };
    });
    const next = upgradeSections(old);
    expect(pcts(next)).toEqual({ wok: 2.4, dumplings: 4.5, prep: 1.2, boba: 0.5, dishwashing: 1.54, bathrooms: 0.46, noodles: 0 });
    expect(sectionsTotalPct(next)).toBe(sectionsTotalPct(old));
    expect(next.sections.filter((s) => ['dishwashing', 'bathrooms', 'noodles'].includes(s.id)).every((s) => s.placeholder)).toBe(true);
  });

  it('does not add a second noodle department', () => {
    const next = upgradeSections(oldSettings((s) => s.push(sec('section-1', 'Noodle station', 'Fideos', 1, false))));
    expect(next.sections.map((s) => s.id)).toEqual(['wok', 'dumplings', 'prep', 'boba', 'dishwashing', 'bathrooms', 'section-1']);
    expect(pcts(next).wok).toBe(2.0);
  });

  it('leaves a list the manager already rearranged alone', () => {
    const renamed = oldSettings((s) => (s[4] = { ...s[4]!, name: { en: 'Dishwashing', es: 'Lavaplatos' } }));
    expect(upgradeSections(renamed)).toBe(renamed);
    const current = defaultSettings();
    current.sections = current.sections.filter((s) => s.id !== 'noodles');
    expect(upgradeSections(current)).toBe(current); // removed noodles stays removed
  });
});

describe('updating a plan made with the old departments', () => {
  const MON = '2026-12-21';
  it('keeps typed hours and extras instead of dropping them', () => {
    let plan = planWithSales([8000, 8000, 8000, 8000, 8000, 8000, 8000], oldSettings());
    plan = setCell(plan, cellKey('restrooms-dish', MON, 'day'), 5);
    plan = setCell(plan, cellKey('wok', MON, 'day'), 7);
    plan = addExtra(plan, { id: 'x', date: MON, hours: 4, type: 'training', sectionId: 'restrooms-dish' });
    const next = refreshSuggestions(plan, defaultSettings(), new Map(), new Map());
    expect(next.cellOverrides).toEqual({
      [cellKey('dishwashing', MON, 'day')]: 3.75,
      [cellKey('bathrooms', MON, 'day')]: 1.25,
      [cellKey('wok', MON, 'day')]: 7,
    });
    expect(next.extras[0]!.sectionId).toBe('dishwashing');
    expect(computeWeek(next).editedCount).toBe(3);
  });
});
