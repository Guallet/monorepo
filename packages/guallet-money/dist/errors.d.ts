export declare class MoneyError extends Error {
    constructor(message?: string);
}
export declare class InvalidCurrencyError extends MoneyError {
    constructor(message?: string);
}
export declare class InvalidAmountError extends TypeError {
    constructor(message?: string);
}
export declare class CurrencyMismatchError extends MoneyError {
    constructor(message?: string);
}
export declare class DivideByZeroError extends MoneyError {
    constructor(message?: string);
}
export declare class InvalidExchangeRateError extends TypeError {
    constructor(message?: string);
}
