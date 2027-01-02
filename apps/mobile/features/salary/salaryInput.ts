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

const digitsOf = (text: string) => text.replaceAll(',', '');

/** Whether one piece of the previous number was added or removed. */
function isSameNumber(text: string, previous: string): boolean {
  const after = digitsOf(text);
  const before = digitsOf(previous);
  const [short, long] =
    after.length < before.length ? [after, before] : [before, after];
  if (short.length === long.length) return false;
  let start = 0;
  while (start < short.length && short[start] === long[start]) start += 1;
  // What is left with one or two digits at the end looks like a pasted decimal.
  if (after === short && /,\d{1,2}$/.test(text)) return false;
  return long.endsWith(short.slice(start));
}

/** Where the cursor is, or what is selected. */
export interface TextSelection {
  start: number;
  end: number;
}

/**
 * Whether the edit put a separator in the text, which the number pad doesn't
 * have. Typing and deleting can leave the same text: it takes the last two
 * selections to tell them apart, because Android can report the cursor after
 * the edit before it reports the edit.
 */
function hasPastedSeparator(
  text: string,
  previous: string,
  selections: TextSelection[],
): boolean {
  const pastesOver = ({ start, end }: TextSelection) => {
    const after = previous.slice(end);
    const before = previous.slice(0, start);
    return (
      text.length >= before.length + after.length &&
      text.startsWith(before) &&
      text.endsWith(after) &&
      text.slice(start, text.length - after.length).includes(',')
    );
  };
  const [latest, earlier] = [...selections].reverse();
  if (!latest) return false;
  if (pastesOver(latest)) return true;
  const isCursorAfterEdit =
    earlier &&
    latest.start === latest.end &&
    latest.start === text.length - (previous.length - earlier.end);
  return Boolean(isCursorAfterEdit) && pastesOver(earlier);
}

/** Writes the thousands separators of whole pounds: "35000" is "35,000". */
export function groupPounds(
  text: string,
  previous = '',
  selections: TextSelection[] = [],
): string {
  if (!/^[\d,]*$/.test(text)) return text;
  if (hasPastedSeparator(text, previous, selections)) return text;
  // Only regroup existing separators while the same number is being edited. A
  // pasted decimal comma must never turn into a larger salary.
  const editing =
    /^\d{1,3}(,\d{3})+$/.test(previous) &&
    (isSingleEdit(text, previous) || isSameNumber(text, previous));
  const isGrouped = /^0\d{0,2}(,\d{3})+$/.test(text);
  if (/,\d/.test(text) && !editing && !isGrouped) return text;
  const digits = digitsOf(text).replace(/^0+(?=\d)/, '');
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.join(',');
}

/** Reads whole pounds, up to one billion. */
export function parsePounds(text: string): number | null {
  // Elsewhere "35.000" is thirty-five thousand, not £35.
  if (/\.\d{3}/.test(text)) return null;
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
