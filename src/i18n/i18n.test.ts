import { describe, expect, it } from 'vitest';
import { en, type MessageKey } from './en';
import { es } from './es';
import { interpolate } from './index';

const keys = Object.keys(en) as MessageKey[];
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  it('Spanish has exactly the English keys', () => {
    expect(Object.keys(es).sort()).toEqual([...keys].sort());
  });
  it('no empty strings', () => {
    for (const k of keys) {
      expect(en[k].trim(), k).not.toBe('');
      expect(es[k].trim(), k).not.toBe('');
    }
  });
  it('each Spanish string uses the same {placeholders} as English', () => {
    for (const k of keys) expect(placeholders(es[k]), k).toEqual(placeholders(en[k]));
  });
  it('plural keys come in .one/.other pairs', () => {
    for (const k of keys) {
      if (k.endsWith('.one')) expect(keys, k).toContain(k.replace(/\.one$/, '.other'));
      if (k.endsWith('.other')) expect(keys, k).toContain(k.replace(/\.other$/, '.one'));
    }
  });
  it('fills placeholders', () => {
    expect(interpolate('avg of {count} {weekdays}', { count: 3, weekdays: 'Saturdays' })).toBe('avg of 3 Saturdays');
    expect(interpolate('{missing} stays', {})).toBe('{missing} stays');
  });
});

describe('Intl formatting for es-US', () => {
  it('money keeps the dollar sign and decimal point', () => {
    expect(new Intl.NumberFormat('es-US', { style: 'currency', currency: 'USD' }).format(1234.5)).toBe('$1,234.50');
  });
});
