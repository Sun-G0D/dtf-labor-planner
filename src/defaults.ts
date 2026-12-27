import { bathroomsSection, DEPARTMENT_PCT, dishwashingSection, noodlesSection } from './calc/departments';
import type { Settings } from './model';

/**
 * Default settings. Every number here can be changed on the Settings page.
 *
 * PLACEHOLDER: the section percentages below are placeholders from the build
 * brief (noodles, dishwashing and bathrooms: see calc/departments.ts), not the kitchen manager's real numbers. Each section carries
 * `placeholder: true`, and the UI shows a "PLACEHOLDER" tag, until its % is changed.
 */
export function defaultSettings(): Settings {
  return {
    hourlyRate: 26,
    coreTargetPct: 9.5,
    ceilingPct: 16.1,
    warningMarginPts: 1.0,
    roundingIncrement: 0.25,
    forecastWeeks: 4,
    blocks: [
      { id: 'am', name: { en: 'AM', es: 'AM' }, startHour: 0 },
      // PM starts at 16:00 (4:00 PM). AM is opening to 3:59 PM.
      { id: 'pm', name: { en: 'PM', es: 'PM' }, startHour: 16 },
    ],
    defaultSplitPct: { am: 40, pm: 60 },
    sections: [
      // PLACEHOLDER percentages (they add up to 9.5 %).
      { id: 'wok', name: { en: 'Wok', es: 'Wok' }, pctOfSales: DEPARTMENT_PCT.wok, placeholder: true },
      noodlesSection(),
      { id: 'dumplings', name: { en: 'Dumplings', es: 'Dumplings' }, pctOfSales: 4.5, placeholder: true },
      { id: 'prep', name: { en: 'Prep', es: 'Preparación' }, pctOfSales: 1.2, placeholder: true },
      { id: 'boba', name: { en: 'Boba', es: 'Boba' }, pctOfSales: 0.5, placeholder: true },
      dishwashingSection(),
      bathroomsSection(),
    ],
  };
}
