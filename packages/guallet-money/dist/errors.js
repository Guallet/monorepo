"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvalidExchangeRateError = exports.DivideByZeroError = exports.CurrencyMismatchError = exports.InvalidAmountError = exports.InvalidCurrencyError = exports.MoneyError = void 0;
class MoneyError extends Error {
    constructor(message) {
        super(message);
        this.name = 'MoneyError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
exports.MoneyError = MoneyError;
class InvalidCurrencyError extends MoneyError {
    constructor(message) {
        super(message);
        this.name = 'InvalidCurrencyError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
exports.InvalidCurrencyError = InvalidCurrencyError;
class InvalidAmountError extends TypeError {
    constructor(message) {
        super(message);
        this.name = 'InvalidAmountError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
exports.InvalidAmountError = InvalidAmountError;
class CurrencyMismatchError extends MoneyError {
    constructor(message) {
        super(message);
        this.name = 'CurrencyMismatchError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
exports.CurrencyMismatchError = CurrencyMismatchError;
class DivideByZeroError extends MoneyError {
    constructor(message) {
        super(message);
        this.name = 'DivideByZeroError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
exports.DivideByZeroError = DivideByZeroError;
class InvalidExchangeRateError extends TypeError {
    constructor(message) {
        super(message);
        this.name = 'InvalidExchangeRateError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
exports.InvalidExchangeRateError = InvalidExchangeRateError;
