import type { IncomeFrequency } from '@guallet/calculators';
import { Currency, parseAmount } from '@guallet/money';

const MAX_POUNDS = 1_000_000_000;
const gbp = Currency.fromISOCode('GBP');

export const frequencyOptions: { value: IncomeFrequency; label: string }[] = [
  { value: 'annual', label: 'Annual' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'weekly', label: 'Weekly' },
];

/** Whether the text comes from typing one digit or deleting one character. */
function isSingleEdit(text: string, previous: string): boolean {
  let start = 0;
  while (start < text.length && text[start] === previous[start]) start += 1;
  const typed =
    /\d/.test(text.charAt(start)) &&
    text.slice(start + 1) === previous.slice(start);
  return typed || text.slice(start) === previous.slice(start + 1);
}

/** Writes the thousands separators of whole pounds: "35000" is "35,000". */
export function groupPounds(text: string, previous = ''): string {
  if (!/^[\d,]*$/.test(text)) return text;
  // Only regroup existing separators during a single edit, anywhere in the text.
  // A pasted decimal comma must never turn into a larger salary.
  const editing =
    /^\d{1,3}(,\d{3})+$/.test(previous) && isSingleEdit(text, previous);
  if (text.includes(',') && !editing) return text;
  const digits = text.replaceAll(',', '');
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.join(',');
}

/** Reads whole pounds, up to one billion. */
export function parsePounds(text: string): number | null {
  try {
    const pounds = parseAmount(text, { format: '1,234.56', currency: gbp });
    const isValid =
      Number.isInteger(pounds) && pounds >= 0 && pounds <= MAX_POUNDS;
    return isValid ? pounds : null;
  } catch {
    return null;
  }
}

/** Reads a percentage. The decimal key of some phones is a comma. */
export function parsePercentage(text: string): number | null {
  const value = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const percentage = Number(value);
  return percentage <= 100 ? percentage : null;
}
