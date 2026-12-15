const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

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

function format({ units, scale }: ScaledDecimal): string {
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
  return negative && text !== '0' ? `-${text}` : text;
}

/**
 * Adds the API's decimal amount strings exactly, so category rollups match
 * the report totals the API computed from the same stored values.
 */
export function addDecimalStrings(left: string, right: string): string {
  const a = parse(left);
  const b = parse(right);
  const scale = Math.max(a.scale, b.scale);
  return format({ units: rescale(a, scale) + rescale(b, scale), scale });
}
