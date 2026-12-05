"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Currency = void 0;
const iso_4217_1 = require("./iso_4217");
const localeUtils_1 = require("../utils/localeUtils");
const errors_1 = require("../errors");
/**
 * (moved to localeUtils)
 * See `src/utils/localeUtils.ts` for locale helpers
 */
/**
 * Represents a currency with its properties
 * Immutable class following ISO 4217 standard
 */
class Currency {
    constructor(name, symbol, code, decimalPlaces) {
        this.name = name;
        this.symbol = symbol;
        this.code = code;
        this.decimalPlaces = decimalPlaces;
    }
    /**
     * Creates a Currency instance from an ISO 4217 currency code
     * @param code - ISO 4217 currency code (e.g. "EUR", "GBP", "USD", etc.)
     * @param locale - Optional locale for symbol formatting
     * @returns Currency instance
     * @throws Error if currency code is invalid
     */
    static fromISOCode(code, locale) {
        // input validation + normalization
        if (typeof code !== 'string' || code.trim().length === 0) {
            throw new errors_1.InvalidCurrencyError('Currency code is required and must be a non-empty string');
        }
        const normalizedCode = code.trim().toUpperCase();
        const currencyData = iso_4217_1.CURRENCIES[normalizedCode];
        if (!currencyData) {
            throw new errors_1.InvalidCurrencyError(`Invalid currency code: "${code}". Must be a valid ISO 4217 code. ` +
                `See https://www.six-group.com/en/pages/iso-4217-currency-table.html`);
        }
        const symbol = (0, localeUtils_1.getCurrencySymbol)(normalizedCode, locale);
        const rawDecimal = Number(currencyData.decimalPlaces);
        const decimalPlaces = Number.isFinite(rawDecimal) && rawDecimal >= 0
            ? Math.trunc(rawDecimal)
            : 0;
        if (Number.isNaN(rawDecimal) || rawDecimal < 0) {
            console.warn(`Invalid decimal places for currency ${normalizedCode}, defaulting to 0`);
        }
        return new Currency(currencyData.name, symbol, normalizedCode, decimalPlaces);
    }
    /**
     * Checks if this currency equals another currency
     */
    equals(other) {
        return this.code === other.code;
    }
    /**
     * Returns a string representation of the currency
     */
    toString() {
        return `${this.code} (${this.name})`;
    }
}
exports.Currency = Currency;
