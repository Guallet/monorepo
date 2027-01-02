import { Currency } from './Currency';

export type RoundingMode =
  | 'HALF_UP' // ties away from zero (Math.round behavior)
  | 'HALF_EVEN' // bankers rounding (ties to even)
  | 'DOWN' // towards -Infinity
  | 'UP' // towards +Infinity
  | 'TOWARDS_ZERO'; // truncation

/**
 * Rounds to the nearest integer or specified decimal places with multiple modes
 * @param decimalPlaces - number of decimal places to round to (defaults to currency decimal places)
 * @param mode - rounding mode (defaults to 'HALF_UP' for backward compatibility)
 */
function roundNumber(
  amount: number,
  places: number,
  mode: RoundingMode,
): number {
  // Already at the requested precision, so no mode should move it. Checked on the
  // decimal text, as scaling very large amounts can lose a unit.
  if (Number(amount.toFixed(Math.min(places, 100))) === amount) {
    return amount;
  }

  const factor = Math.pow(10, places);
  const scaled = amount * factor;

  // Amounts carry floating point noise: 1.1 + 2.2 is 3.3000000000000003. Treat
  // the amount as being at a target if it is the closest number to it, or only a
  // few representable steps away. The limits, in minor units, are a floor for the
  // noise that subtracting similar amounts leaves, and a cap that keeps real
  // fractions of very large amounts.
  const steps = Math.abs(scaled) * Number.EPSILON * 4;
  const tolerance = Math.max(1e-11, Math.min(steps, 1e-3));
  const isAt = (target: number) =>
    target / factor === amount || Math.abs(scaled - target) <= tolerance;

  const nearest = Math.round(scaled);
  if (isAt(nearest)) {
    return nearest / factor;
  }

  switch (mode) {
    case 'HALF_UP': {
      const floorVal = Math.floor(scaled);
      if (isAt(floorVal + 0.5)) {
        // tie: move away from zero
        return (scaled >= 0 ? floorVal + 1 : floorVal) / factor;
      }
      return Math.round(scaled) / factor;
    }

    case 'HALF_EVEN': {
      const floorVal = Math.floor(scaled);
      if (isAt(floorVal + 0.5)) {
        // tie: choose the nearest even integer
        const evenCandidate =
          Math.abs(floorVal) % 2 === 0 ? floorVal : floorVal + 1;
        return evenCandidate / factor;
      }
      return Math.round(scaled) / factor;
    }

    case 'DOWN':
      return Math.floor(scaled) / factor;

    case 'UP':
      return Math.ceil(scaled) / factor;

    case 'TOWARDS_ZERO':
      return (scaled >= 0 ? Math.floor(scaled) : Math.ceil(scaled)) / factor;

    default:
      return Math.round(scaled) / factor;
  }
}

/**
 * Converts an amount to whole minor units (e.g. pennies). Returns undefined if
 * it has a fraction of one, or is too large to tell one unit from the next.
 */
function toMinorUnits(amount: number, currency: Currency): number | undefined {
  const factor = Math.pow(10, currency.decimalPlaces);
  // From the decimal text, as multiplying very large amounts can lose a unit
  const units = Number(amount.toFixed(currency.decimalPlaces).replace('.', ''));
  const isExact =
    Number.isSafeInteger(units) &&
    units / factor === amount &&
    (units + 1) / factor !== amount &&
    (units - 1) / factor !== amount;
  return isExact ? units : undefined;
}

/**
 * Adds amounts in the same currency. Uses whole minor units when all of them
 * allow it, so the result is exact: 0.1 + 0.2 is 0.3, not 0.30000000000000004.
 */
function sumAmounts(amounts: readonly number[], currency: Currency): number {
  let total = 0;
  for (const amount of amounts) {
    const units = toMinorUnits(amount, currency);
    if (units === undefined || !Number.isSafeInteger(total + units)) {
      return sumNumbers(amounts);
    }
    total += units;
  }
  return total / Math.pow(10, currency.decimalPlaces);
}

/**
 * Adds numbers without building up floating point error over a long list, by
 * tracking what each addition loses (Neumaier summation)
 */
function sumNumbers(values: readonly number[]): number {
  let total = 0;
  let lost = 0;
  for (const value of values) {
    const next = total + value;
    lost +=
      Math.abs(total) >= Math.abs(value)
        ? total - next + value
        : value - next + total;
    total = next;
  }
  return total + lost;
}

/**
 * Turns weights into whole numbers in the same proportions, so shares can be
 * calculated exactly: [0.1, 0.25] becomes [10, 25]
 */
function toIntegerWeights(weights: readonly number[]): bigint[] {
  const decimals = weights.map((weight) => {
    const [digits, exponent = '0'] = String(weight).split('e');
    const fraction = digits.split('.')[1] ?? '';
    return Math.max(0, fraction.length - Number(exponent));
  });
  // toFixed accepts up to 100 decimals
  const scale = Math.min(100, Math.max(0, ...decimals));
  return weights.map((weight) =>
    BigInt(weight.toFixed(scale).replace('.', '')),
  );
}

/**
 * Formatting options for money display
 */
export interface MoneyFormatOptions {
  locale?: string;
  useSymbol?: boolean;
  useGrouping?: boolean;
  showPositiveSign?: boolean;
}

/**
 * Converts a money value into the target currency.
 * It decides the exchange rate and any rounding of the converted amount.
 */
export type MoneyConverter = (money: Money, targetCurrency: Currency) => Money;

import { getDefaultLocale } from '../utils/localeUtils';
import {
  MoneyError,
  InvalidAmountError,
  DivideByZeroError,
  CurrencyMismatchError,
  InvalidExchangeRateError,
} from '../errors';

/**
 * (moved to localeUtils)
 * See `src/utils/localeUtils.ts` for locale helpers
 */

/**
 * Represents a monetary value with its currency
 * Immutable class for safe currency calculations
 */
export class Money {
  readonly amount: number;
  readonly currency: Currency;

  private constructor(amount: number, currency: Currency) {
    // Parse amount to ensure it's a number (handles string inputs)
    const parsed = Number(amount);
    if (Number.isNaN(parsed)) {
      throw new InvalidAmountError(
        `Invalid amount: ${amount}. Amount cannot be NaN.`,
      );
    }
    if (!Number.isFinite(parsed)) {
      throw new InvalidAmountError(
        `Invalid amount: ${amount}. Amount must be a valid number.`,
      );
    }
    this.amount = parsed;
    this.currency = currency;
  }

  /**
   * Creates Money from amount and currency code
   * @param amount - The monetary amount
   * @param currencyCode - ISO 4217 currency code
   */
  static fromCurrencyCode({
    amount,
    currencyCode,
  }: {
    amount: number;
    currencyCode: string;
  }): Money {
    const currency = Currency.fromISOCode(currencyCode);
    return new Money(amount, currency);
  }

  /**
   * Creates Money from amount and Currency instance
   * @param amount - The monetary amount
   * @param currency - Currency instance
   */
  static from({
    amount,
    currency,
  }: {
    amount: number;
    currency: Currency;
  }): Money {
    return new Money(amount, currency);
  }

  /**
   * Creates zero money for a given currency
   */
  static zero(currency: Currency): Money {
    return new Money(0, currency);
  }

  /**
   * Adds up a list of money values (must all be the same currency).
   * Throws a MoneyError for an empty list, which has no currency.
   */
  static sum(values: readonly Money[]): Money {
    Money.assertNotEmpty(values);
    const [first] = values;
    values.forEach((value) => first.assertSameCurrency(value));
    return new Money(
      sumAmounts(
        values.map((value) => value.amount),
        first.currency,
      ),
      first.currency,
    );
  }

  /**
   * Returns the lowest of a list of money values (must all be the same
   * currency). Throws a MoneyError for an empty list.
   */
  static min(values: readonly Money[]): Money {
    Money.assertNotEmpty(values);
    return values.reduce((min, value) => (value.lessThan(min) ? value : min));
  }

  /**
   * Returns the highest of a list of money values (must all be the same
   * currency). Throws a MoneyError for an empty list.
   */
  static max(values: readonly Money[]): Money {
    Money.assertNotEmpty(values);
    return values.reduce((max, value) =>
      value.greaterThan(max) ? value : max,
    );
  }

  /**
   * Returns the mean of a list of money values (must all be the same
   * currency). The result is not rounded. Throws a MoneyError for an empty list.
   */
  static average(values: readonly Money[]): Money {
    return Money.sum(values).divide(values.length);
  }

  /**
   * Returns the middle value of a list of money values (must all be the same
   * currency), or the mean of the two middle ones when the list has an even
   * length. The result is not rounded. Throws a MoneyError for an empty list.
   */
  static median(values: readonly Money[]): Money {
    Money.assertNotEmpty(values);
    const sorted = [...values].sort((a, b) => a.compareTo(b));
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1
      ? sorted[middle]
      : Money.average([sorted[middle - 1], sorted[middle]]);
  }

  /**
   * Formats the money value as a localized string
   * @param options - Formatting options or locale string
   */
  format(options?: MoneyFormatOptions | string): string {
    return Money.formatValue(this.amount, this.currency.code, options);
  }

  /** Formats a decimal string without losing its precision to a number conversion. */
  static formatDecimal(
    amount: `${number}`,
    currency: Currency,
    options?: MoneyFormatOptions | string,
  ): string {
    return Money.formatValue(amount, currency.code, options);
  }

  /**
   * Formats an amount in any three-letter currency code. ISO 4217 also has
   * codes that this package leaves out, such as funds and metals: there can be
   * no Money of those, but saved amounts can have them.
   */
  static formatAmount(
    amount: number,
    currencyCode: string,
    options?: MoneyFormatOptions | string,
  ): string {
    return Money.formatValue(amount, currencyCode, options);
  }

  private static formatValue(
    amount: number | `${number}`,
    currencyCode: string,
    options?: MoneyFormatOptions | string,
  ): string {
    const locale =
      typeof options === 'string'
        ? options
        : (options?.locale ?? getDefaultLocale());
    const useSymbol =
      typeof options === 'object' ? (options.useSymbol ?? true) : true;
    const useGrouping =
      typeof options === 'object' ? (options.useGrouping ?? true) : true;
    const showPositiveSign =
      typeof options === 'object' ? (options.showPositiveSign ?? false) : false;

    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      currencySign: 'standard',
      currencyDisplay: useSymbol ? 'narrowSymbol' : 'code',
      useGrouping,
      // Decide the sign from the rounded amount, so a value that displays as
      // zero never gets a plus sign.
      signDisplay: showPositiveSign ? 'exceptZero' : 'auto',
    }).format(amount);
  }

  /**
   * Adds another money value (must be same currency)
   */
  add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(
      sumAmounts([this.amount, other.amount], this.currency),
      this.currency,
    );
  }

  /**
   * Subtracts another money value (must be same currency)
   */
  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(
      sumAmounts([this.amount, -other.amount], this.currency),
      this.currency,
    );
  }

  /**
   * Multiplies money by a factor
   */
  multiply(factor: number): Money {
    if (!Number.isFinite(factor)) {
      throw new InvalidAmountError(
        `Invalid factor: ${factor}. Factor must be a finite number.`,
      );
    }
    return new Money(this.amount * factor, this.currency);
  }

  /**
   * Divides money by a divisor
   */
  divide(divisor: number): Money {
    if (!Number.isFinite(divisor)) {
      throw new InvalidAmountError(
        `Invalid divisor: ${divisor}. Divisor must be a finite number.`,
      );
    }
    if (divisor === 0) {
      throw new DivideByZeroError('Cannot divide by zero');
    }
    return new Money(this.amount / divisor, this.currency);
  }

  /**
   * Returns a percentage of the money value, e.g. `percent(10)` is 10% of it.
   * The result is not rounded.
   */
  percent(percentage: number): Money {
    if (!Number.isFinite(percentage)) {
      throw new InvalidAmountError(
        `Invalid percentage: ${percentage}. Percentage must be a finite number.`,
      );
    }
    return new Money((this.amount * percentage) / 100, this.currency);
  }

  /**
   * Returns this value divided by another one, as a number: £25 of £100 is
   * 0.25 (must be same currency)
   */
  ratio(other: Money): number {
    this.assertSameCurrency(other);
    if (other.isZero()) {
      throw new DivideByZeroError('Cannot calculate a ratio to zero');
    }
    return this.amount / other.amount;
  }

  /**
   * Splits the money value in proportion to the given weights without losing
   * any minor unit (e.g. pennies). Units that can't be split evenly go to the
   * first shares, one each. A weight of 0 always gets nothing.
   *
   * The value is first rounded to the currency's decimal places.
   * @param weights - one per share, e.g. `[2, 1]` for two thirds and one third
   */
  allocate(weights: readonly number[]): Money[] {
    const isValid = weights.every(
      (weight) => weight >= 0 && weight <= Number.MAX_SAFE_INTEGER,
    );
    const integerWeights = isValid ? toIntegerWeights(weights) : [];
    const totalWeight = integerWeights.reduce((sum, w) => sum + w, BigInt(0));
    if (totalWeight === BigInt(0)) {
      throw new InvalidAmountError(
        `Invalid weights: [${weights.join(', ')}]. Weights must be zero or positive numbers, with at least one above zero.`,
      );
    }

    const factor = Math.pow(10, this.currency.decimalPlaces);
    const units = toMinorUnits(this.round().amount, this.currency);
    if (units === undefined) {
      throw new InvalidAmountError(
        `Invalid amount: ${this.amount}. Amount is too large to allocate exactly.`,
      );
    }

    // Split the absolute value, so a debt is shared out like a credit
    const absoluteUnits = Math.abs(units);
    const shares = integerWeights.map((weight) =>
      Number((BigInt(absoluteUnits) * weight) / totalWeight),
    );
    let remaining =
      absoluteUnits - shares.reduce((sum, share) => sum + share, 0);

    return shares.map((share, index) => {
      let shareUnits = share;
      if (remaining > 0 && integerWeights[index] > BigInt(0)) {
        shareUnits += 1;
        remaining -= 1;
      }
      const isDebt = units < 0 && shareUnits > 0;
      return new Money(
        (isDebt ? -shareUnits : shareUnits) / factor,
        this.currency,
      );
    });
  }

  /**
   * Returns absolute value (positive)
   */
  abs(): Money {
    return new Money(Math.abs(this.amount), this.currency);
  }

  /**
   * Negates the money value
   */
  negate(): Money {
    return new Money(-this.amount, this.currency);
  }

  /**
   * Rounds to the currency's decimal places
   * @param mode - rounding mode (defaults to 'HALF_UP')
   */
  round(mode?: RoundingMode): Money;
  /**
   * Rounds to the given decimal places
   * @param decimalPlaces - defaults to the currency's decimal places
   * @param mode - rounding mode (defaults to 'HALF_UP')
   */
  round(decimalPlaces?: number, mode?: RoundingMode): Money;
  round(
    placesOrMode?: number | RoundingMode,
    modeWithPlaces: RoundingMode = 'HALF_UP',
  ): Money {
    const [decimalPlaces, mode] =
      typeof placesOrMode === 'string'
        ? [undefined, placesOrMode]
        : [placesOrMode, modeWithPlaces];
    if (
      decimalPlaces !== undefined &&
      (!Number.isInteger(decimalPlaces) || decimalPlaces < 0)
    ) {
      throw new InvalidAmountError(
        `Invalid decimalPlaces: ${decimalPlaces}. Decimal places must be a non-negative integer.`,
      );
    }
    const places = decimalPlaces ?? this.currency.decimalPlaces;
    const rounded = roundNumber(this.amount, places, mode);
    return new Money(rounded, this.currency);
  }

  /**
   * Compares with another money value. Returns -1 if this value is lower, 0 if
   * both are equal and 1 if this value is greater.
   * @param converter - Converts `other` to this currency before comparing.
   * Only called when the currencies differ; without it, comparing different
   * currencies throws a CurrencyMismatchError.
   */
  compareTo(other: Money, converter?: MoneyConverter): -1 | 0 | 1 {
    const comparable = this.toComparable(other, converter);
    if (this.amount === comparable.amount) {
      return 0;
    }
    return this.amount > comparable.amount ? 1 : -1;
  }

  /**
   * Checks if equals another money value. Without a converter, values in
   * different currencies are never equal.
   * @param converter - Converts `other` to this currency when they differ
   */
  equals(other: Money, converter?: MoneyConverter): boolean {
    if (!converter && !this.currency.equals(other.currency)) {
      return false;
    }
    return this.compareTo(other, converter) === 0;
  }

  /**
   * Checks if greater than another money value
   * @param converter - Required to compare different currencies
   */
  greaterThan(other: Money, converter?: MoneyConverter): boolean {
    return this.compareTo(other, converter) > 0;
  }

  /**
   * Checks if greater than or equal to another money value
   * @param converter - Required to compare different currencies
   */
  greaterThanOrEqual(other: Money, converter?: MoneyConverter): boolean {
    return this.compareTo(other, converter) >= 0;
  }

  /**
   * Checks if less than another money value
   * @param converter - Required to compare different currencies
   */
  lessThan(other: Money, converter?: MoneyConverter): boolean {
    return this.compareTo(other, converter) < 0;
  }

  /**
   * Checks if less than or equal to another money value
   * @param converter - Required to compare different currencies
   */
  lessThanOrEqual(other: Money, converter?: MoneyConverter): boolean {
    return this.compareTo(other, converter) <= 0;
  }

  /**
   * Checks if the amount is zero
   */
  isZero(): boolean {
    return this.amount === 0;
  }

  /**
   * Checks if the amount is positive
   */
  isPositive(): boolean {
    return this.amount > 0;
  }

  /**
   * Checks if the amount is negative
   */
  isNegative(): boolean {
    return this.amount < 0;
  }

  /**
   * Converts to a different currency (requires conversion rate)
   */
  convertTo(targetCurrency: Currency, rate: number): Money {
    if (this.currency.equals(targetCurrency)) {
      return this;
    }
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new InvalidExchangeRateError(
        `Invalid conversion rate: ${rate}. Rate must be a positive finite number.`,
      );
    }
    return new Money(this.amount * rate, targetCurrency);
  }

  /**
   * Returns a plain object representation
   */
  toJSON() {
    return {
      amount: this.amount,
      currency: this.currency.code,
    };
  }

  /**
   * Returns a string representation
   */
  toString(): string {
    return this.format();
  }

  /**
   * Returns the other value in this currency, converting it when needed
   */
  private toComparable(other: Money, converter?: MoneyConverter): Money {
    const comparable =
      converter && !this.currency.equals(other.currency)
        ? converter(other, this.currency)
        : other;
    // Also rejects a converter that returns the wrong currency
    this.assertSameCurrency(comparable);
    return comparable;
  }

  /**
   * Asserts that a list has values, as an empty one has no currency
   */
  private static assertNotEmpty(values: readonly Money[]): void {
    if (values.length === 0) {
      throw new MoneyError('Expected at least one money value, got none');
    }
  }

  /**
   * Asserts that two money values have the same currency
   */
  private assertSameCurrency(other: Money): void {
    if (!this.currency.equals(other.currency)) {
      throw new CurrencyMismatchError(
        `Currency mismatch: Cannot operate on ${this.currency.code} and ${other.currency.code}`,
      );
    }
  }
}
