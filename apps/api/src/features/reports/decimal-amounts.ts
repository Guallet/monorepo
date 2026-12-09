/**
 * Exact arithmetic on the decimal strings PostgreSQL returns for numeric
 * columns. Amounts are scaled to integers (BigInt) so report totals keep the
 * stored precision instead of accumulating floating-point or rounding error.
 */

type ScaledDecimal = { units: bigint; scale: number };

const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

function toDecimalString(value: number | string): string {
  const text = String(value).trim();
  if (DECIMAL_PATTERN.test(text)) return text;
  // Numbers such as 1e-7 stringify in exponent form; expand them first.
  const expanded = Number(text).toFixed(20);
  if (!DECIMAL_PATTERN.test(expanded)) {
    throw new TypeError(`Invalid decimal amount: ${text}`);
  }
  return expanded;
}

function parse(value: number | string): ScaledDecimal {
  const text = toDecimalString(value);
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const units = BigInt(whole + fraction);
  return { units: negative ? -units : units, scale: fraction.length };
}

function rescale(value: ScaledDecimal, scale: number): bigint {
  return value.units * 10n ** BigInt(scale - value.scale);
}

function format({ units, scale }: ScaledDecimal): string {
  const negative = units < 0n;
  let digits = (negative ? -units : units).toString();
  if (scale > 0) {
    digits = digits.padStart(scale + 1, '0');
    digits = `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
  }
  return negative ? `-${digits}` : digits;
}

function combine(
  left: number | string,
  right: number | string,
  sign: 1n | -1n,
): ScaledDecimal {
  const a = parse(left);
  const b = parse(right);
  const scale = Math.max(a.scale, b.scale);
  return { units: rescale(a, scale) + sign * rescale(b, scale), scale };
}

/** Adds two decimal strings exactly, keeping the larger fractional scale. */
export function addDecimals(
  left: number | string,
  right: number | string,
): string {
  return format(combine(left, right, 1n));
}

/** Subtracts `right` from `left` exactly, keeping the larger scale. */
export function subtractDecimals(
  left: number | string,
  right: number | string,
): string {
  return format(combine(left, right, -1n));
}

/** Returns the absolute value of a decimal string. */
export function absDecimal(value: number | string): string {
  const text = toDecimalString(value);
  return text.startsWith('-') ? text.slice(1) : text;
}

/** Compares a decimal string with zero: -1, 0 or 1. */
export function decimalSign(value: number | string): -1 | 0 | 1 {
  const { units } = parse(value);
  if (units === 0n) return 0;
  return units < 0n ? -1 : 1;
}

/** Drops trailing fractional zeros: "7.300" → "7.3", "-7.00" → "-7". */
export function trimDecimal(value: string): string {
  let end = value.length;
  if (value.includes('.')) {
    while (value[end - 1] === '0') end--;
    if (value[end - 1] === '.') end--;
  }
  const trimmed = value.slice(0, end);
  return trimmed === '-0' || trimmed === '' ? '0' : trimmed;
}
