/**
 * (moved to localeUtils)
 * See `src/utils/localeUtils.ts` for locale helpers
 */
/**
 * Represents a currency with its properties
 * Immutable class following ISO 4217 standard
 */
export declare class Currency {
    readonly name: string;
    readonly symbol: string;
    readonly code: string;
    readonly decimalPlaces: number;
    private constructor();
    /**
     * Creates a Currency instance from an ISO 4217 currency code
     * @param code - ISO 4217 currency code (e.g. "EUR", "GBP", "USD", etc.)
     * @param locale - Optional locale for symbol formatting
     * @returns Currency instance
     * @throws Error if currency code is invalid
     */
    static fromISOCode(code: string, locale?: string): Currency;
    /**
     * Checks if this currency equals another currency
     */
    equals(other: Currency): boolean;
    /**
     * Returns a string representation of the currency
     */
    toString(): string;
}
