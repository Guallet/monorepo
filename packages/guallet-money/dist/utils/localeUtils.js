"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDefaultLocale = getDefaultLocale;
exports.getCurrencySymbol = getCurrencySymbol;
/**
 * Default locale to use when no locale is specified
 * Can be overridden by environment or user preference
 */
const DEFAULT_LOCALE = 'en-US';
/**
 * Gets the locale from the environment, with fallback to default
 */
function getDefaultLocale() {
    if (typeof navigator !== 'undefined' && navigator.language) {
        return navigator.language;
    }
    return DEFAULT_LOCALE;
}
/**
 * Extracts the currency symbol from a formatted currency string
 */
function getCurrencySymbol(code, locale) {
    try {
        const formatted = (0)
            .toLocaleString(locale || getDefaultLocale(), {
            style: 'currency',
            currency: code,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
            currencySign: 'standard',
            currencyDisplay: 'narrowSymbol',
            useGrouping: true,
        })
            .replaceAll(/\d/g, '')
            .trim();
        return formatted || code;
    }
    catch (error) {
        console.warn(`Failed to get currency symbol for ${code}, using code as fallback`, error);
        return code;
    }
}
