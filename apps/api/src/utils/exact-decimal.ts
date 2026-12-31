/** A number, or a decimal as PostgreSQL sends it: a string. */
type Decimal = number | string;

/** An amount as an exact integer: '1.50' is 150 with 2 decimals. */
function parse(amount: Decimal) {
  // Small numbers are written with an exponent: 0.00000015 is '1.5e-7'.
  const [digits, exponent = '0'] = String(amount).split('e');
  const [whole, fraction = ''] = digits.split('.');
  return {
    units: BigInt(whole + fraction),
    decimals: fraction.length - Number(exponent),
  };
}

function combine(
  a: Decimal,
  b: Decimal,
  operation: (left: bigint, right: bigint) => bigint,
): number {
  const [left, right] = [parse(a), parse(b)];
  const decimals = Math.max(left.decimals, right.decimals);
  const scale = (value: typeof left) =>
    value.units * 10n ** BigInt(decimals - value.decimals);
  return Number(`${operation(scale(left), scale(right))}e${-decimals}`);
}

/** `a + b` without the error of adding floats: 0.1 + 0.2 is 0.3. */
export function addExact(a: Decimal, b: Decimal): number {
  return combine(a, b, (left, right) => left + right);
}

/** `a - b` without the error of subtracting floats: 100.3 - 100.1 is 0.2. */
export function subtractExact(a: Decimal, b: Decimal): number {
  return combine(a, b, (left, right) => left - right);
}

/**
 * The exact sum, written with at least `decimals` decimals, or more if an
 * amount has them: 0.1 + 0.2 with 2 decimals is '0.30'.
 */
export function sumExact(amounts: Decimal[], decimals: number): string {
  const parsed = amounts.map(parse);
  // Not Math.max(...): a month can have more amounts than a call has arguments.
  const scale = parsed.reduce(
    (most, amount) => Math.max(most, amount.decimals),
    decimals,
  );
  const units = parsed.reduce(
    (sum, amount) =>
      sum + amount.units * 10n ** BigInt(scale - amount.decimals),
    0n,
  );
  const digits = String(units < 0n ? -units : units).padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const fraction = digits.slice(digits.length - scale);
  const sign = units < 0n ? '-' : '';
  return sign + whole + (fraction && `.${fraction}`);
}
