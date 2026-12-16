/* oxlint-disable no-control-regex -- Deliberately reject or strip control characters from outbound data. */
import { createHash } from 'node:crypto';

export const INSTRUCTIONS_VERSION = 1;
export const STATE_VERSION = 1;
export const hash = (value: unknown): string =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

const MAX_MASK_INPUT = 4096;

/**
 * Caps the text masked per transaction so regex cost stays bounded. A token cut
 * at the boundary is dropped whole, so no partial identifier escapes masking.
 */
function boundInput(value: string): string {
  if (value.length <= MAX_MASK_INPUT) return value;
  let end = MAX_MASK_INPUT;
  while (end > 0 && !isWhitespace(value[end - 1])) end--;
  return value.slice(0, end);
}

function isWhitespace(char: string | undefined): boolean {
  return char?.trim() === '';
}

function looksLikeEmail(token: string): boolean {
  const at = token.lastIndexOf('@');
  if (at <= 0) return false;
  const labels = token.slice(at + 1).split('.');
  return labels.length > 1 && labels.every((label) => label.length > 0);
}

/** Replaces each whitespace-separated token that holds an address. */
function maskEmails(value: string): string {
  return value
    .split(/(\s+)/)
    .map((token) => (looksLikeEmail(token) ? '[email]' : token))
    .join('');
}

/** ISO 13616 check: move the first four characters to the end, mod 97 is 1. */
function isIban(candidate: string): boolean {
  const compact = candidate.replaceAll(' ', '').toUpperCase();
  if (compact.length < 15 || compact.length > 34) return false;
  let remainder = 0;
  for (const char of compact.slice(4) + compact.slice(0, 4)) {
    const value = Number.parseInt(char, 36);
    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97;
  }
  return remainder === 1;
}

/**
 * Masks IBANs, contiguous or in groups of four. The checksum keeps ordinary
 * text such as "PP12 AMAZON MARKETPLACE" intact. Trailing words the pattern
 * swallowed (" TO", " SHOP CAFE") are dropped one by one and retried.
 */
function maskIbans(value: string): string {
  return value.replace(
    /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/gi,
    (match) => {
      // Drop swallowed trailing words one at a time until the checksum holds.
      for (
        let cut = match.length;
        cut > 0;
        cut = match.lastIndexOf(' ', cut - 1)
      )
        if (isIban(match.slice(0, cut))) return `[iban]${match.slice(cut)}`;
      return match;
    },
  );
}

const DIGIT_SEPARATORS = new Set([' ', '-', '.']);
const isDigit = (char: string | undefined) =>
  char !== undefined && char >= '0' && char <= '9';

/**
 * Masks long numbers written in groups, such as "4111 1111 1111 1111" or
 * "4111-1111-1111-1111". A run is digits joined by single separators; runs
 * holding 13 or more digits (card length) are masked. Linear, no regex.
 */
function maskGroupedNumbers(value: string): string {
  let out = '';
  let i = 0;
  while (i < value.length) {
    if (!isDigit(value[i])) {
      out += value[i];
      i++;
      continue;
    }
    let end = i;
    let digits = 0;
    let j = i;
    while (j < value.length) {
      if (isDigit(value[j])) {
        digits++;
        j++;
        end = j;
      } else if (DIGIT_SEPARATORS.has(value[j]) && isDigit(value[j + 1])) j++;
      else break;
    }
    out += digits >= 13 ? '[number]' : value.slice(i, end);
    i = end;
  }
  return out;
}

export function maskText(
  value: string | null | undefined,
  limit: number,
): string {
  const cleaned = boundInput(value ?? '')
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    // Collapse first so "4111  1111  1111  1111" is still one grouped number.
    .replace(/\s+/g, ' ');
  return maskGroupedNumbers(maskEmails(maskIbans(cleaned)))
    .replace(/\d{6,}/g, '[number]')
    .trim()
    .slice(0, limit);
}
export function buildState(
  transaction: {
    description?: string | null;
    notes?: string | null;
    amount: number | string;
    currency: string;
  },
  sendNotes: boolean,
) {
  let type = 'neutral';
  if (Number(transaction.amount) > 0) type = 'income';
  else if (Number(transaction.amount) < 0) type = 'expense';
  return {
    description: maskText(transaction.description, 300),
    ...(sendNotes ? { notes: maskText(transaction.notes, 500) } : {}),
    type,
    currency: transaction.currency,
  };
}
export type CategoryInput = {
  id: string;
  name: string;
  parentId?: string | null;
};
export type CategoryOption = { key: string; categoryId: string; label: string };
export function buildOptions(categories: CategoryInput[]): CategoryOption[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  // Invalid ancestry becomes a root; cycles must not silently remove every option.
  const parent = new Map<string, string>();
  for (const c of categories) {
    let current = c;
    const seen = new Set([c.id]);
    let valid = true;
    while (current.parentId && byId.has(current.parentId)) {
      if (seen.has(current.parentId)) {
        valid = false;
        break;
      }
      seen.add(current.parentId);
      current = byId.get(current.parentId)!;
    }
    if (valid && c.parentId && byId.has(c.parentId))
      parent.set(c.id, c.parentId);
  }
  const parents = new Set(parent.values());
  return categories
    .filter((c) => !parents.has(c.id))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((c, index) => {
      const labels = [c.name];
      let id = parent.get(c.id);
      while (id) {
        labels.unshift(byId.get(id)!.name);
        id = parent.get(id);
      }
      return {
        key: `q${index}`,
        categoryId: c.id,
        label: labels
          .map((s) => s.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 64))
          .join(' > '),
      };
    });
}
export function resolveScores(
  options: CategoryOption[],
  scores: Record<string, number>,
  threshold: number,
  margin: number,
) {
  const keys = Object.keys(scores);
  if (
    keys.length !== options.length ||
    options.some(
      (o) =>
        !Object.prototype.hasOwnProperty.call(scores, o.key) || //NOSONAR -- The configured TS lib predates Object.hasOwn.
        !Number.isFinite(scores[o.key]) ||
        scores[o.key] < 0 ||
        scores[o.key] > 1,
    )
  )
    throw new Error('Invalid decision answers');
  const ranked = options
    .map((o) => ({ ...o, score: scores[o.key] }))
    .sort((a, b) => b.score - a.score);
  const top = ranked[0];
  if (
    !top ||
    top.score < threshold ||
    top.score === ranked[1]?.score ||
    top.score - (ranked[1]?.score ?? 0) + Number.EPSILON < margin
  )
    return null;
  return { categoryId: top.categoryId, confidence: top.score };
}
