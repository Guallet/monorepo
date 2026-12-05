import { Currency } from './Currency';
export type RoundingMode = 'HALF_UP' | 'HALF_EVEN' | 'DOWN' | 'UP' | 'TOWARDS_ZERO';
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
 * (moved to localeUtils)
 * See `src/utils/localeUtils.ts` for locale helpers
 */
/**
 * Represents a monetary value with its currency
 * Immutable class for safe currency calculations
 */
export declare class Money {
    readonly amount: number;
    readonly currency: Currency;
    private constructor();
    /**
     * Creates Money from amount and currency code
     * @param amount - The monetary amount
     * @param currencyCode - ISO 4217 currency code
     */
    static fromCurrencyCode({ amount, currencyCode, }: {
        amount: number;
        currencyCode: string;
    }): Money;
    /**
     * Creates Money from amount and Currency instance
     * @param amount - The monetary amount
     * @param currency - Currency instance
     */
    static from({ amount, currency, }: {
        amount: number;
        currency: Currency;
    }): Money;
    /**
     * Creates zero money for a given currency
     */
    static zero(currency: Currency): Money;
    /**
     * Formats the money value as a localized string
     * @param options - Formatting options or locale string
     */
    format(options?: MoneyFormatOptions | string): string;
    /** Formats a decimal string without losing its precision to a number conversion. */
    static formatDecimal(amount: `${number}`, currency: Currency, options?: MoneyFormatOptions | string): string;
    private static formatValue;
    /**
     * Adds another money value (must be same currency)
     */
    add(other: Money): Money;
    /**
     * Subtracts another money value (must be same currency)
     */
    subtract(other: Money): Money;
    /**
     * Multiplies money by a factor
     */
    multiply(factor: number): Money;
    /**
     * Divides money by a divisor
     */
    divide(divisor: number): Money;
    /**
     * Returns absolute value (positive)
     */
    abs(): Money;
    /**
     * Negates the money value
     */
    negate(): Money;
    /**
     * Rounds to the nearest integer or specified decimal places with multiple modes
     */
    round(decimalPlaces?: number, mode?: RoundingMode): Money;
    /**
     * Checks if equals another money value
     */
    equals(other: Money): boolean;
    /**
     * Checks if greater than another money value
     */
    greaterThan(other: Money): boolean;
    /**
     * Checks if greater than or equal to another money value
     */
    greaterThanOrEqual(other: Money): boolean;
    /**
     * Checks if less than another money value
     */
    lessThan(other: Money): boolean;
    /**
     * Checks if less than or equal to another money value
     */
    lessThanOrEqual(other: Money): boolean;
    /**
     * Checks if the amount is zero
     */
    isZero(): boolean;
    /**
     * Checks if the amount is positive
     */
    isPositive(): boolean;
    /**
     * Checks if the amount is negative
     */
    isNegative(): boolean;
    /**
     * Converts to a different currency (requires conversion rate)
     */
    convertTo(targetCurrency: Currency, rate: number): Money;
    /**
     * Returns a plain object representation
     */
    toJSON(): {
        amount: number;
        currency: string;
    };
    /**
     * Returns a string representation
     */
    toString(): string;
    /**
     * Asserts that two money values have the same currency
     */
    private assertSameCurrency;
}
