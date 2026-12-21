import { describe, expect, it } from 'vitest';
import { meterStatus, readMeter } from './meter';
import { defaultSettings } from '../defaults';

// Easy numbers: $10,000 sales at $20/h.
//   ceiling 16.1 %  = $1,610 = 80.5 h
//   close at 15.1 % = $1,510 = 75.5 h
const s = { ...defaultSettings(), hourlyRate: 20 };

describe('meter status boundaries', () => {
  it('green (OK) just below the warning margin', () => {
    expect(meterStatus(10_000, 75.25, s)).toBe('ok');
  });
  it('yellow (Close) exactly at ceiling − margin', () => {
    expect(meterStatus(10_000, 75.5, s)).toBe('close');
  });
  it('yellow (Close) exactly at the ceiling', () => {
    expect(meterStatus(10_000, 80.5, s)).toBe('close');
  });
  it('red (Over) just above the ceiling', () => {
    expect(meterStatus(10_000, 80.75, s)).toBe('over');
  });
  it('the warning margin is a setting', () => {
    expect(meterStatus(10_000, 75.5, { ...s, warningMarginPts: 0.5 })).toBe('ok');
    expect(meterStatus(10_000, 78.0, { ...s, warningMarginPts: 0.5 })).toBe('close');
  });
  it('no sales → "nosales", never a misleading green', () => {
    expect(meterStatus(0, 10, s)).toBe('nosales');
    expect(meterStatus(0, 0, s)).toBe('nosales');
  });
});

describe('meter with the real defaults ($26/h, $50,000 week)', () => {
  const d = defaultSettings();
  it('one cent over the ceiling is Over', () => {
    // ceiling $8,050; 309.62 h × $26 = $8,050.12
    expect(meterStatus(50_000, 309.62, d)).toBe('over');
    expect(meterStatus(50_000, 309.61, d)).toBe('close'); // $8,049.86
  });
  it('the warning line is $7,550 (15.1 %)', () => {
    expect(meterStatus(50_000, 290.0, d)).toBe('ok'); // $7,540
    expect(meterStatus(50_000, 290.5, d)).toBe('close'); // $7,553
  });
});

describe('readMeter', () => {
  it('reports core %, total %, and hours left', () => {
    const m = readMeter(50_000, 182.75, 40, defaultSettings());
    expect(m.corePct!.toFixed(2)).toBe('9.50'); // 182.75 × 26 / 50,000 = 9.503 %
    expect(m.totalPct!.toFixed(2)).toBe('11.58');
    expect(m.totalHours).toBe(222.75);
    expect(m.hoursLeft.toFixed(2)).toBe('86.87'); // 309.615 − 222.75
    expect(m.status).toBe('ok');
  });
  it('shows no percentages without sales', () => {
    const m = readMeter(0, 10, 0, defaultSettings());
    expect(m.corePct).toBeNull();
    expect(m.totalPct).toBeNull();
    expect(m.status).toBe('nosales');
  });
});
