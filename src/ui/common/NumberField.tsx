import { useEffect, useState, type InputHTMLAttributes } from 'react';

/**
 * Read a number the way people type it: "8000", "8,000", "$8,000.50", "3.5",
 * and also "3,5" (comma as decimal point, common in Spanish). Returns null if
 * it isn't a number.
 */
export function parseNumber(text: string): number | null {
  let s = text.trim().replace(/[$\s]/g, '');
  if (s === '') return null;
  if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); // "3,5" → 3.5
  else s = s.replace(/,/g, ''); // "8,000.50" → 8000.50
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function show(value: number | null): string {
  if (value === null) return '';
  return String(Math.round(value * 100) / 100);
}

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number | null;
  /**
   * Called on every keystroke that forms a valid number (so totals update live),
   * and with `null` when the field is left empty.
   */
  onValue(n: number | null): void;
  min?: number;
  max?: number;
  label: string;
  invalid?: boolean;
}

/** A text box for numbers that updates live and never fights the person typing. */
export function NumberField({ value, onValue, min = 0, max, label, invalid, className, ...rest }: Props) {
  const [draft, setDraft] = useState(show(value));
  const [focused, setFocused] = useState(false);
  const [bad, setBad] = useState(false);

  // Follow outside changes (e.g. "reset") unless the person is typing here.
  useEffect(() => {
    if (!focused) {
      setDraft(show(value));
      setBad(false);
    }
  }, [value, focused]);

  const ok = (n: number | null): n is number => n !== null && n >= min && (max === undefined || n <= max);

  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-label={label}
      aria-invalid={bad || invalid || undefined}
      className={`num-input${bad || invalid ? ' is-invalid' : ''}${className ? ` ${className}` : ''}`}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        if (text.trim() === '') {
          setBad(false);
          return; // decided on blur
        }
        const n = parseNumber(text);
        if (ok(n)) {
          setBad(false);
          if (n !== value) onValue(n);
        } else {
          setBad(true);
        }
      }}
      onBlur={() => {
        setFocused(false);
        if (draft.trim() === '') {
          if (value !== null) onValue(null);
          return;
        }
        // Invalid text: go back to the last good value.
        if (!ok(parseNumber(draft))) setDraft(show(value));
        setBad(false);
      }}
      onKeyDown={(e) => {
        // Enter finishes typing. Inside a form it also submits it (like any text box).
        if (e.key === 'Enter') {
          e.preventDefault();
          const input = e.currentTarget;
          const form = input.form;
          input.blur();
          form?.requestSubmit();
        }
      }}
    />
  );
}
