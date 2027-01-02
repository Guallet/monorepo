import type { IncomeFrequency } from '@guallet/calculators';
import { Currency, parseAmount } from '@guallet/money';

const MAX_POUNDS = 1_000_000_000;
const gbp = Currency.fromISOCode('GBP');
/** What is left of "1,050,000" without the 1. */
const LEADING_ZERO_GROUPS = /^0\d{0,2}(,\d{3})+$/;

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
 * What the edit wrote, and whether over a selection. Null if the selections
 * don't explain the edit. Typing and deleting can leave the same text: it takes
 * the last two selections to tell them apart, because Android can report the
 * cursor after the edit before it reports the edit.
 */
function getWritten(
  text: string,
  previous: string,
  selections: TextSelection[],
): { written: string; isReplacement: boolean } | null {
  const writtenOver = ({ start, end }: TextSelection) => {
    const before = previous.slice(0, start);
    const after = previous.slice(end);
    const isExplained =
      text.length >= before.length + after.length &&
      text.startsWith(before) &&
      text.endsWith(after);
    if (!isExplained) return null;
    return {
      written: text.slice(start, text.length - after.length),
      isReplacement: end > start,
    };
  };
  const [latest, earlier] = [...selections].reverse();
  if (!latest) return null;
  const isCursorAfterEdit =
    earlier &&
    latest.start === latest.end &&
    latest.start === text.length - (previous.length - earlier.end);
  return (
    writtenOver(latest) ?? (isCursorAfterEdit ? writtenOver(earlier) : null)
  );
}

/**
 * The text after deleting a separator, without the digit next to it too:
 * the one before it for backspace, the one after it for forward delete. The
 * separator alone would be written back, and the key would seem broken.
 */
function deleteNextToSeparator(
  text: string,
  previous: string,
  selections: TextSelection[],
): string {
  const [latest, earlier] = [...selections].reverse();
  let index = previous.indexOf(',');
  while (index > 0) {
    if (text === previous.slice(0, index) + previous.slice(index + 1)) {
      // Android can report the cursor after a backspace before the edit.
      const isForward =
        latest?.start === index &&
        latest.end === index &&
        earlier?.end !== index + 1;
      const digit = isForward ? index : index - 1;
      return text.slice(0, digit) + text.slice(digit + 1);
    }
    index = previous.indexOf(',', index + 1);
  }
  return text;
}

/** Writes the thousands separators of whole pounds: "35000" is "35,000". */
export function groupPounds(
  text: string,
  previous = '',
  selections: TextSelection[] = [],
): string {
  if (!/^[\d,]*$/.test(text)) return text;
  const edit = getWritten(text, previous, selections);
  // The number pad has no separator, so this was pasted.
  if (edit?.written.includes(',')) return text;
  // Only regroup existing separators while the same number is being edited. A
  // pasted decimal comma must never turn into a larger salary.
  const editing =
    /^\d{1,3}(,\d{3})+$/.test(previous) &&
    (edit?.isReplacement ||
      isSingleEdit(text, previous) ||
      isSameNumber(text, previous));
  const isGrouped = LEADING_ZERO_GROUPS.test(text);
  if (/,\d/.test(text) && !editing && !isGrouped) return text;
  const edited = edit?.isReplacement
    ? text
    : deleteNextToSeparator(text, previous, selections);
  let digits = digitsOf(edited);
  // Without the 3, "30,000" keeps its zeros, so that a 4 can take its place.
  const isDeletion = digits.length < digitsOf(previous).length;
  if (!isDeletion) digits = digits.replace(/^0+(?=\d)/, '');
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
    const amount = LEADING_ZERO_GROUPS.test(text) ? digitsOf(text) : text;
    const pounds = parseAmount(amount, { format: '1,234.56', currency: gbp });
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
