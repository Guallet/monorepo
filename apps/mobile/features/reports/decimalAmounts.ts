const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

/** A decimal amount string, as the API returns and `Money.formatDecimal` takes. */
export type DecimalAmount = `${number}`;

type ScaledDecimal = { units: bigint; scale: number };

function parse(value: string): ScaledDecimal {
  const match = DECIMAL.exec(value.trim());
  if (!match) throw new TypeError(`Invalid decimal amount: ${value}`);
  const [, sign, whole, fraction = ''] = match;
  const units = BigInt(`${whole}${fraction}`);
  return { units: sign ? -units : units, scale: fraction.length };
}

function rescale(value: ScaledDecimal, scale: number): bigint {
  return value.units * BigInt(10) ** BigInt(scale - value.scale);
}

function format({ units, scale }: ScaledDecimal): DecimalAmount {
  const negative = units < BigInt(0);
  const digits = (negative ? -units : units)
    .toString()
    .padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  let fraction = digits.slice(digits.length - scale);
  let end = fraction.length;
  while (end > 0 && fraction[end - 1] === '0') end -= 1;
  fraction = fraction.slice(0, end);
  const text = fraction ? `${whole}.${fraction}` : whole;
  return (negative && text !== '0' ? `-${text}` : text) as DecimalAmount;
}

/**
 * Adds the API's decimal amount strings exactly, so category rollups match
 * the report totals the API computed from the same stored values.
 */
export function addDecimalStrings(left: string, right: string): DecimalAmount {
  const a = parse(left);
  const b = parse(right);
  const scale = Math.max(a.scale, b.scale);
  return format({ units: rescale(a, scale) + rescale(b, scale), scale });
}

/** Validates and normalises an API decimal string, e.g. `-0.50` to `-0.5`. */
export function toDecimalAmount(value: string): DecimalAmount {
  return format(parse(value));
}

export function negateDecimal(value: string): DecimalAmount {
  const { units, scale } = parse(value);
  return format({ units: -units, scale });
}
