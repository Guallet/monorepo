# @guallet/money

A robust, type-safe library for handling money and currency operations in TypeScript/JavaScript applications. Follows ISO 4217 standards and provides immutable money objects with arithmetic operations.

## Features

- ✅ **Immutable**: All operations return new instances, ensuring data integrity
- ✅ **Type-safe**: Full TypeScript support with strict typing
- ✅ **ISO 4217 compliant**: Supports all standard currency codes
- ✅ **Arithmetic operations**: Add, subtract, multiply, divide and calculate percentages and ratios
- ✅ **Splitting**: Divide money into shares without losing pennies
- ✅ **List operations**: Sum, min, max, average and median
- ✅ **Comparison methods**: Compare money values safely
- ✅ **Flexible formatting**: Localized currency formatting with customization
- ✅ **Cross-platform**: Works in Node.js, browsers, and React Native
- ✅ **Zero dependencies**: Lightweight and fast

## Installation

```bash
pnpm add @guallet/money
```

## Quick Start

```typescript
import { Money, Currency } from '@guallet/money';

// Create money from currency code
const price = Money.fromCurrencyCode({
  amount: 99.99,
  currencyCode: 'GBP',
});

// Format with locale
console.log(price.format()); // "£99.99"
console.log(price.format('de-DE')); // "99,99 £"

// Arithmetic operations
const tax = price.multiply(0.2);
const total = price.add(tax);
console.log(total.format()); // "£119.99"

// Comparison
if (total.greaterThan(price)) {
  console.log('Total is higher than price');
}
```

## API Documentation

### Money Class

`Money` is immutable: every method returns a new value and leaves the original
unchanged. The examples below use this helper to stay short:

```typescript
const gbp = (amount: number) =>
  Money.fromCurrencyCode({ amount, currencyCode: 'GBP' });
```

| Group                               | Methods                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| [Create](#creating-money)           | `fromCurrencyCode`, `from`, `zero`                                                        |
| [Arithmetic](#arithmetic)           | `add`, `subtract`, `multiply`, `divide`, `percent`, `ratio`                               |
| [Split](#splitting-money)           | `allocate`                                                                                |
| [Lists](#list-operations)           | `sum`, `min`, `max`, `average`, `median`                                                  |
| [Sign](#sign)                       | `abs`, `negate`                                                                           |
| [Round](#rounding)                  | `round`                                                                                   |
| [Compare](#comparison)              | `equals`, `greaterThan`, `greaterThanOrEqual`, `lessThan`, `lessThanOrEqual`, `compareTo` |
| [Check](#checks)                    | `isZero`, `isPositive`, `isNegative`                                                      |
| [Convert](#currency-conversion)     | `convertTo`                                                                               |
| [Format and serialize](#formatting) | `format`, `formatDecimal`, `toString`, `toJSON`                                           |

#### Creating Money

```typescript
// From a currency code (most common)
Money.fromCurrencyCode({ amount: 100, currencyCode: 'GBP' }); // £100.00

// From a Currency instance
const currency = Currency.fromISOCode('EUR');
Money.from({ amount: 50, currency }); // €50.00

// Zero, useful as the starting point of a total
Money.zero(currency); // €0.00
```

The amount must be a finite number, or `InvalidAmountError` is thrown. An
unknown currency code throws `InvalidCurrencyError`.

#### Parsing amounts

`parseAmount` reads an amount written as text, such as a cell of a CSV file:

```typescript
parseAmount('1.234,56', { format: '1.234,56' }); // 1234.56
parseAmount('-115,53'); // -115.53, the only way to read it

const currency = Currency.fromISOCode('JPY');
parseAmount('100.5', { currency }); // throws InvalidAmountError
```

- `format` says how decimals and thousands are written. It is one of
  `AMOUNT_FORMATS`: `1,234.56`, `1.234,56`, `1 234,56`, `1 234.56` or
  `1'234.56`.
- Without a format, text that can be read as different amounts throws
  `AmbiguousAmountError`: `1,234` is 1234 or 1.234.
- With a `currency`, amounts with more decimals than it has are rejected, not
  rounded.
- Anything else throws `InvalidAmountError`, including exponents (`1e3`),
  hexadecimal (`0x10`) and currency symbols.

#### Arithmetic

None of these methods round the result. Call [`round()`](#rounding) when you need
the currency's precision.

```typescript
// add and subtract: both values must have the same currency,
// or they throw CurrencyMismatchError
gbp(100).add(gbp(50)); // £150.00
gbp(100).subtract(gbp(30)); // £70.00

// multiply and divide: by a number, not by another Money.
// Dividing by 0 throws DivideByZeroError
gbp(100).multiply(1.5); // £150.00
gbp(100).divide(4); // £25.00

// percent: a percentage of the value. percent(10) is 10%
gbp(250).percent(10); // £25.00
gbp(250).percent(2.5); // £6.25

// ratio: how much one value is of another, as a number.
// Both must have the same currency, and the other value can't be zero
gbp(25).ratio(gbp(100)); // 0.25
gbp(120).ratio(gbp(100)); // 1.2
```

`percent` takes whole percentages (10 for 10%) but `ratio` returns a fraction
(0.1 for 10%). Multiply a ratio by 100 to show it as a percentage.

`add`, `subtract` and `Money.sum` are exact for amounts in whole pennies (or the
smallest unit of the currency): £0.10 plus £0.20 is exactly £0.30.

#### Splitting Money

`allocate(weights)` splits a value into shares that always add up to the
original. Dividing and rounding can't do that: £100 divided by 3 and rounded
gives three shares of £33.33, and a penny is lost.

```typescript
// Equal shares: the leftover penny goes to the first one
gbp(100).allocate([1, 1, 1]); // £33.34, £33.33, £33.33

// Percentages
gbp(100).allocate([70, 30]); // £70.00, £30.00

// Any proportion: the first share is twice the second
gbp(100).allocate([2, 1]); // £66.67, £33.33
```

- Leftover pennies go to the first shares, one each. A weight of 0 gets nothing.
- It uses the smallest unit of the currency, so yen are split into whole yen.
- The value is rounded to the currency's decimal places before splitting.
- Weights must be zero or positive, with at least one above zero, or
  `InvalidAmountError` is thrown.

If you already have the original numbers, use them as the weights instead of
calculating ratios first. Ratios such as 5/6 can't be stored exactly, which can
move a penny:

```typescript
const total = gbp(6);

// Good: the exact proportions
total.allocate([5, 1]); // £5.00, £1.00

// Avoid: 5/6 and 1/6 are approximate
total.allocate([gbp(5).ratio(total), gbp(1).ratio(total)]); // £5.01, £0.99
```

#### List Operations

These static methods take a list with at least one value, all in the same
currency. They throw `MoneyError` for an empty list and `CurrencyMismatchError`
for mixed currencies.

```typescript
const values = [gbp(10), gbp(20), gbp(30), gbp(100)];

Money.sum(values); // £160.00
Money.min(values); // £10.00
Money.max(values); // £100.00

// average: the mean, which is the sum divided by the number of values
Money.average(values); // £40.00

// median: the middle value once sorted, or the mean of the two middle values
// when there is an even number of them
Money.median(values); // £25.00
```

Use `median` for a typical value when a few very large or small ones would skew
the average, as £100 does here. `average` and `median` don't round.

#### Sign

```typescript
// abs: removes the sign
gbp(-25).abs(); // £25.00

// negate: flips the sign
gbp(100).negate(); // -£100.00
```

#### Rounding

`round` takes the decimal places, the rounding mode, both or neither. By default
it uses the currency's decimal places and `HALF_UP`.

```typescript
gbp(10.567).round(); // £10.57
gbp(10.567).round('DOWN'); // £10.56
gbp(10.567).round(0); // £11.00
gbp(10.567).round(1, 'DOWN'); // £10.50
```

| Mode           | Rounds to                            | 2.345 | -2.345 |
| -------------- | ------------------------------------ | ----- | ------ |
| `HALF_UP`      | Nearest, with ties away from zero    | 2.35  | -2.35  |
| `HALF_EVEN`    | Nearest, with ties to the even digit | 2.34  | -2.34  |
| `UP`           | The next higher value                | 2.35  | -2.34  |
| `DOWN`         | The next lower value                 | 2.34  | -2.35  |
| `TOWARDS_ZERO` | The value closer to zero (truncates) | 2.34  | -2.34  |

Amounts are stored as JavaScript numbers. For strict accounting, consider storing
minor units (e.g. pennies) or using a decimal library.

#### Comparison

```typescript
gbp(100).equals(gbp(100)); // true
gbp(100).greaterThan(gbp(50)); // true
gbp(100).greaterThanOrEqual(gbp(100)); // true
gbp(100).lessThan(gbp(50)); // false
gbp(100).lessThanOrEqual(gbp(100)); // true

// compareTo: -1 if lower, 0 if equal, 1 if greater
gbp(100).compareTo(gbp(50)); // 1

// Sort from lowest to highest
[gbp(100), gbp(50)].sort((a, b) => a.compareTo(b)); // £50.00, £100.00
```

##### Comparing different currencies

Every comparison method accepts an optional `MoneyConverter`. When the
currencies differ, it converts the other value to the currency of the value you
call the method on. It is not called when both currencies match.

```typescript
import { Money, type MoneyConverter } from '@guallet/money';

const pounds = Money.fromCurrencyCode({ amount: 60, currencyCode: 'GBP' });
const euros = Money.fromCurrencyCode({ amount: 100, currencyCode: 'EUR' });

// Example rates: 1 EUR = 0.5 GBP, 1 GBP = 2 EUR. Look up the real rate for the
// pair here. It must work in both directions.
const converter: MoneyConverter = (money, targetCurrency) => {
  const rate = money.currency.code === 'EUR' ? 0.5 : 2;
  return money.convertTo(targetCurrency, rate).round();
};

pounds.greaterThan(euros, converter); // true (60 GBP > 50 GBP)
pounds.compareTo(euros, converter); // 1
euros.compareTo(pounds, converter); // -1 (100 EUR < 120 EUR)
```

Without a converter, `equals` returns `false` for different currencies and the
other methods throw `CurrencyMismatchError`. They also throw it if the converter
returns a value in the wrong currency. Amounts are compared exactly, so round in
the converter if you need equality at the currency's precision.

Rounding in the converter makes the result depend on which value you start from,
because only the other value is converted. With the rates above, £0.51 equals
€1.01 (£0.505, rounded to £0.51), but €1.01 doesn't equal £0.51 (€1.02). To sort
or match values in several currencies, convert them all to one currency first:

```typescript
const toPounds = (money: Money) =>
  money.currency.equals(pounds.currency)
    ? money.round()
    : converter(money, pounds.currency);

[pounds, euros].map(toPounds).sort((a, b) => a.compareTo(b)); // £50.00, £60.00
```

#### Checks

```typescript
gbp(0).isZero(); // true
gbp(100).isPositive(); // true
gbp(-5).isNegative(); // true
```

#### Currency Conversion

`convertTo` multiplies the amount by the rate you give it, without rounding. The
rate must be a positive number, or `InvalidExchangeRateError` is thrown.
Converting to the same currency returns the value unchanged.

```typescript
const euro = Currency.fromISOCode('EUR');

// Example rate: 1 GBP = 1.15 EUR
gbp(100).convertTo(euro, 1.15).round(); // €115.00
```

#### Formatting

```typescript
const price = Money.fromCurrencyCode({ amount: 1234.56, currencyCode: 'EUR' });

// format: with the default locale, a given locale, or options
price.format(); // "€1,234.56"
price.format('de-DE'); // "1.234,56 €"
price.format({
  locale: 'en-GB',
  useSymbol: true, // false shows the currency code instead of the symbol
  useGrouping: false, // no thousand separators
  showPositiveSign: true, // show + for positive amounts
}); // "+€1234.56"

// toString: the same as format() with no options
price.toString(); // "€1,234.56"

// formatDecimal: formats a decimal string too large or precise for a number
Money.formatDecimal('9007199254740993.31', price.currency); // "€9,007,199,254,740,993.31"
```

#### Serialization

```typescript
// toJSON: also used by JSON.stringify
gbp(100).toJSON(); // { amount: 100, currency: 'GBP' }
```

### Currency Class

#### Creating Currency

```typescript
// From ISO code
const gbp = Currency.fromISOCode('GBP');
const eur = Currency.fromISOCode('EUR', 'de-DE'); // With custom locale

// Access properties
console.log(gbp.code); // "GBP"
console.log(gbp.name); // "British Pound Sterling"
console.log(gbp.symbol); // "£"
console.log(gbp.decimalPlaces); // 2
```

#### Currency Methods

```typescript
const gbp2 = Currency.fromISOCode('GBP');
const eur = Currency.fromISOCode('EUR');

// Compare currencies
gbp2.equals(eur); // false

// String representation
gbp2.toString(); // "GBP (British Pound Sterling)"
```

## Error Handling

The library throws descriptive, domain-specific errors so you can handle cases precisely by type.

```typescript
import {
  InvalidCurrencyError,
  InvalidAmountError,
  AmbiguousAmountError,
  CurrencyMismatchError,
  DivideByZeroError,
  InvalidExchangeRateError,
} from '@guallet/money';

// Invalid currency code
try {
  Money.fromCurrencyCode({ amount: 100, currencyCode: 'INVALID' });
} catch (error) {
  if (error instanceof InvalidCurrencyError) {
    // handle invalid currency
  }
}

// Currency mismatch in operations
try {
  const gbp = Money.fromCurrencyCode({ amount: 100, currencyCode: 'GBP' });
  const eur = Money.fromCurrencyCode({ amount: 100, currencyCode: 'EUR' });
  gbp.add(eur);
} catch (error) {
  if (error instanceof CurrencyMismatchError) {
    // handle mismatched currencies
  }
}

// Invalid amount / divide by zero / invalid exchange rate
try {
  Money.fromCurrencyCode({ amount: NaN, currencyCode: 'GBP' });
} catch (error) {
  if (error instanceof InvalidAmountError) {
    // handle invalid amount
  }
}

try {
  Money.fromCurrencyCode({ amount: 100, currencyCode: 'GBP' }).divide(0);
} catch (error) {
  if (error instanceof DivideByZeroError) {
    // handle division by zero
  }
}

try {
  Money.fromCurrencyCode({ amount: 100, currencyCode: 'GBP' }).convertTo(
    eur,
    0,
  );
} catch (error) {
  if (error instanceof InvalidExchangeRateError) {
    // handle invalid exchange rate
  }
}
```

## Public API

The package exposes explicit named exports (no barrel re-exports):

```ts
import {
  Currency,
  Money,
  type MoneyConverter,
  type MoneyFormatOptions,
  type RoundingMode,
  AMOUNT_FORMATS,
  parseAmount,
  type AmountFormat,
  type ParseAmountOptions,
  ISO4217Currencies,
  ISO4217CurrenciesArray,
  // Errors
  MoneyError,
  InvalidCurrencyError,
  InvalidAmountError,
  AmbiguousAmountError,
  CurrencyMismatchError,
  DivideByZeroError,
  InvalidExchangeRateError,
} from '@guallet/money';
```

---

## Best Practices

### ✅ DO

```typescript
// Use fromCurrencyCode for most cases
const price = Money.fromCurrencyCode({ amount: 99.99, currencyCode: 'GBP' });

// Store amounts as numbers, convert to Money when needed
interface Product {
  price: number;
  currency: string;
}

function displayPrice(product: Product) {
  return Money.fromCurrencyCode({
    amount: product.price,
    currencyCode: product.currency,
  }).format();
}

// Chain operations
const total = price
  .multiply(1.2) // Add 20% markup
  .round() // Round to currency precision
  .format(); // Display
```

### ❌ DON'T

```typescript
// Don't perform arithmetic on raw numbers
const price = 99.99;
const tax = price * 0.2; // ❌ Floating point errors

// Don't mix currencies without explicit conversion
const gbp = Money.fromCurrencyCode({ amount: 100, currencyCode: 'GBP' });
const eur = Money.fromCurrencyCode({ amount: 100, currencyCode: 'EUR' });
gbp.add(eur); // ❌ Throws error

// Don't mutate Money instances (they're immutable anyway)
const money = Money.fromCurrencyCode({ amount: 100, currencyCode: 'GBP' });
money.amount = 200; // ❌ Won't work (readonly)
```

## TypeScript Support

Full TypeScript support with strict typing:

```typescript
import { Money, Currency, MoneyFormatOptions } from '@guallet/money';

function calculateTax(price: Money, rate: number): Money {
  return price.multiply(rate);
}

const options: MoneyFormatOptions = {
  locale: 'en-US',
  useGrouping: true,
  showPositiveSign: false,
};
```

## Platform Compatibility

- ✅ Node.js 14+
- ✅ Modern browsers (Chrome, Firefox, Safari, Edge)
- ✅ React Native
- ✅ Server-side rendering (Next.js, etc.)

The library automatically detects the environment and uses appropriate locale defaults.

## License

Apache-2.0
