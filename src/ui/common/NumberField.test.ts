import { describe, expect, it } from 'vitest';
import { parseNumber } from './NumberField';

describe('parseNumber (what people type into number boxes)', () => {
  it('reads plain and formatted numbers', () => {
    expect(parseNumber('8000')).toBe(8000);
    expect(parseNumber('8,000')).toBe(8000);
    expect(parseNumber('$8,000.50')).toBe(8000.5);
    expect(parseNumber(' 3.75 ')).toBe(3.75);
    expect(parseNumber('.5')).toBe(0.5);
  });
  it('reads a comma decimal ("3,5" = 3.5), common in Spanish', () => {
    expect(parseNumber('3,5')).toBe(3.5);
    expect(parseNumber('3,25')).toBe(3.25);
  });
  it('rejects things that are not numbers', () => {
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('3..5')).toBeNull();
    expect(parseNumber('1e5')).toBeNull();
  });
});
