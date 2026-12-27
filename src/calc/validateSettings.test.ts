import { describe, expect, it } from 'vitest';
import { sectionsTotalPct, validateSettings } from './validateSettings';
import { defaultSettings } from '../defaults';

describe('settings validation', () => {
  it('defaults are valid', () => {
    expect(validateSettings(defaultSettings())).toEqual({});
  });
  it('placeholder sections add up to 9.5 %, matching the core target', () => {
    const s = defaultSettings();
    expect(sectionsTotalPct(s)).toBe(9.5);
    expect(sectionsTotalPct(s)).toBe(s.coreTargetPct);
  });
  it('sections not matching the core target is allowed', () => {
    const s = defaultSettings();
    s.sections[0]!.pctOfSales += 1;
    expect(sectionsTotalPct(s)).toBe(10.5);
    expect(validateSettings(s)).toEqual({});
  });
  it('flags bad numbers', () => {
    const s = { ...defaultSettings(), hourlyRate: 0, ceilingPct: 120, warningMarginPts: -1, forecastWeeks: 2.5 };
    expect(validateSettings(s)).toEqual({
      hourlyRate: 'positive',
      ceilingPct: 'percent',
      warningMarginPts: 'nonNegative',
      forecastWeeks: 'weeks',
    });
  });
  it('flags a section with no name or a bad %', () => {
    const s = defaultSettings();
    s.sections[2] = { ...s.sections[2]!, name: { en: ' ', es: '' }, pctOfSales: -2 };
    expect(validateSettings(s)).toEqual({ 'section.dumplings.pct': 'percent', 'section.dumplings.name': 'required' });
  });
});
