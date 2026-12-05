"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Money = void 0;
const Currency_1 = require("./Currency");
/**
 * Rounds to the nearest integer or specified decimal places with multiple modes
 * @param decimalPlaces - number of decimal places to round to (defaults to currency decimal places)
 * @param mode - rounding mode (defaults to 'HALF_UP' for backward compatibility)
 */
function roundNumber(amount, places, mode) {
    const factor = Math.pow(10, places);
    const scaled = amount * factor;
    const EPS = 1e-9;
    switch (mode) {
        case 'HALF_UP': {
            const floorVal = Math.floor(scaled);
            const frac = scaled - floorVal;
            if (Math.abs(frac - 0.5) < EPS) {
                // tie: move away from zero
                return (scaled >= 0 ? floorVal + 1 : floorVal) / factor;
            }
            return Math.round(scaled) / factor;
        }
        case 'HALF_EVEN': {
            const floorVal = Math.floor(scaled);
            const frac = scaled - floorVal;
            if (Math.abs(frac - 0.5) < EPS) {
                // tie: choose the nearest even integer
                const evenCandidate = Math.abs(floorVal) % 2 === 0 ? floorVal : floorVal + 1;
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
const localeUtils_1 = require("../utils/localeUtils");
const errors_1 = require("../errors");
/**
 * (moved to localeUtils)
 * See `src/utils/localeUtils.ts` for locale helpers
 */
/**
 * Represents a monetary value with its currency
 * Immutable class for safe currency calculations
 */
class Money {
    constructor(amount, currency) {
        // Parse amount to ensure it's a number (handles string inputs)
        const parsed = Number(amount);
        if (Number.isNaN(parsed)) {
            throw new errors_1.InvalidAmountError(`Invalid amount: ${amount}. Amount cannot be NaN.`);
        }
        if (!Number.isFinite(parsed)) {
            throw new errors_1.InvalidAmountError(`Invalid amount: ${amount}. Amount must be a valid number.`);
        }
        this.amount = parsed;
        this.currency = currency;
    }
    /**
     * Creates Money from amount and currency code
     * @param amount - The monetary amount
     * @param currencyCode - ISO 4217 currency code
     */
    static fromCurrencyCode({ amount, currencyCode, }) {
        const currency = Currency_1.Currency.fromISOCode(currencyCode);
        return new Money(amount, currency);
    }
    /**
     * Creates Money from amount and Currency instance
     * @param amount - The monetary amount
     * @param currency - Currency instance
     */
    static from({ amount, currency, }) {
        return new Money(amount, currency);
    }
    /**
     * Creates zero money for a given currency
     */
    static zero(currency) {
        return new Money(0, currency);
    }
    /**
     * Formats the money value as a localized string
     * @param options - Formatting options or locale string
     */
    format(options) {
        return Money.formatValue(this.amount, this.currency, options);
    }
    /** Formats a decimal string without losing its precision to a number conversion. */
    static formatDecimal(amount, currency, options) {
        return Money.formatValue(amount, currency, options);
    }
    static formatValue(amount, currency, options) {
        const locale = typeof options === 'string'
            ? options
            : (options?.locale ?? (0, localeUtils_1.getDefaultLocale)());
        const useSymbol = typeof options === 'object' ? (options.useSymbol ?? true) : true;
        const useGrouping = typeof options === 'object' ? (options.useGrouping ?? true) : true;
        const showPositiveSign = typeof options === 'object' ? (options.showPositiveSign ?? false) : false;
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currency.code,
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
    add(other) {
        this.assertSameCurrency(other);
        return new Money(this.amount + other.amount, this.currency);
    }
    /**
     * Subtracts another money value (must be same currency)
     */
    subtract(other) {
        this.assertSameCurrency(other);
        return new Money(this.amount - other.amount, this.currency);
    }
    /**
     * Multiplies money by a factor
     */
    multiply(factor) {
        if (!Number.isFinite(factor)) {
            throw new errors_1.InvalidAmountError(`Invalid factor: ${factor}. Factor must be a finite number.`);
        }
        return new Money(this.amount * factor, this.currency);
    }
    /**
     * Divides money by a divisor
     */
    divide(divisor) {
        if (!Number.isFinite(divisor)) {
            throw new errors_1.InvalidAmountError(`Invalid divisor: ${divisor}. Divisor must be a finite number.`);
        }
        if (divisor === 0) {
            throw new errors_1.DivideByZeroError('Cannot divide by zero');
        }
        return new Money(this.amount / divisor, this.currency);
    }
    /**
     * Returns absolute value (positive)
     */
    abs() {
        return new Money(Math.abs(this.amount), this.currency);
    }
    /**
     * Negates the money value
     */
    negate() {
        return new Money(-this.amount, this.currency);
    }
    /**
     * Rounds to the nearest integer or specified decimal places with multiple modes
     */
    round(decimalPlaces, mode = 'HALF_UP') {
        if (decimalPlaces !== undefined &&
            (!Number.isInteger(decimalPlaces) || decimalPlaces < 0)) {
            throw new errors_1.InvalidAmountError(`Invalid decimalPlaces: ${decimalPlaces}. Decimal places must be a non-negative integer.`);
        }
        const places = decimalPlaces ?? this.currency.decimalPlaces;
        const rounded = roundNumber(this.amount, places, mode);
        return new Money(rounded, this.currency);
    }
    /**
     * Checks if equals another money value
     */
    equals(other) {
        return this.currency.equals(other.currency) && this.amount === other.amount;
    }
    /**
     * Checks if greater than another money value
     */
    greaterThan(other) {
        this.assertSameCurrency(other);
        return this.amount > other.amount;
    }
    /**
     * Checks if greater than or equal to another money value
     */
    greaterThanOrEqual(other) {
        this.assertSameCurrency(other);
        return this.amount >= other.amount;
    }
    /**
     * Checks if less than another money value
     */
    lessThan(other) {
        this.assertSameCurrency(other);
        return this.amount < other.amount;
    }
    /**
     * Checks if less than or equal to another money value
     */
    lessThanOrEqual(other) {
        this.assertSameCurrency(other);
        return this.amount <= other.amount;
    }
    /**
     * Checks if the amount is zero
     */
    isZero() {
        return this.amount === 0;
    }
    /**
     * Checks if the amount is positive
     */
    isPositive() {
        return this.amount > 0;
    }
    /**
     * Checks if the amount is negative
     */
    isNegative() {
        return this.amount < 0;
    }
    /**
     * Converts to a different currency (requires conversion rate)
     */
    convertTo(targetCurrency, rate) {
        if (this.currency.equals(targetCurrency)) {
            return this;
        }
        if (!Number.isFinite(rate) || rate <= 0) {
            throw new errors_1.InvalidExchangeRateError(`Invalid conversion rate: ${rate}. Rate must be a positive finite number.`);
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
    toString() {
        return this.format();
    }
    /**
     * Asserts that two money values have the same currency
     */
    assertSameCurrency(other) {
        if (!this.currency.equals(other.currency)) {
            throw new errors_1.CurrencyMismatchError(`Currency mismatch: Cannot operate on ${this.currency.code} and ${other.currency.code}`);
        }
    }
}
exports.Money = Money;
