import type { MoneyDto, PropertyDto } from '@guallet/api-client';
import {
  Currency,
  InvalidAmountError,
  Money,
  parseAmount,
} from '@guallet/money';

/** What a number input holds: a string while empty or partly typed. */
export type AmountValue = number | string;

export function toMoney({ amount, currency }: MoneyDto): Money {
  return Money.fromCurrencyCode({ amount, currencyCode: currency });
}

/** Reads what a `MoneyInput` holds: a string for an amount with many digits. */
function readAmount(value: AmountValue, currencyCode: string): number {
  const currency = Currency.fromISOCode(currencyCode);
  const amount = parseAmount(String(value), { format: '1,234.56', currency });
  // The input can have rounded a larger one already, so its text is no proof.
  if (amount * 10 ** currency.decimalPlaces > Number.MAX_SAFE_INTEGER) {
    throw new InvalidAmountError(`Amount too large to be exact: ${value}`);
  }
  return amount;
}

/** Whether an input is empty or holds an amount that can be saved exactly. */
export function isAmountValid(value: AmountValue, currency: string): boolean {
  if (value === '') return true;
  try {
    readAmount(value, currency);
    return true;
  } catch (error) {
    if (error instanceof InvalidAmountError) return false;
    throw error;
  }
}

/**
 * The amount of an input as money, or null when it is empty.
 *
 * @throws InvalidAmountError unless `isAmountValid`
 */
export function toMoneyDto(
  value: AmountValue,
  currency: string,
): MoneyDto | null {
  if (value === '') return null;
  return { amount: readAmount(value, currency), currency };
}

/** What the user gets for the property, or its value while they own it. */
export function propertyWorth(property: PropertyDto): MoneyDto {
  return property.salePrice ?? property.currentValue;
}

/** Share of the value still owed; null without a value or a known debt. */
export function loanToValue(property: PropertyDto): number | null {
  const { currentValue, mortgageDebt } = property;
  if (currentValue.amount <= 0 || !mortgageDebt) return null;
  return toMoney(mortgageDebt).ratio(toMoney(currentValue)) * 100;
}

/** The gain against everything paid; null without a price to compare to. */
export function gainPercentage(property: PropertyDto): number | null {
  const { gain, purchasePrice, purchaseCosts } = property;
  if (!gain || !purchasePrice) return null;
  const price = toMoney(purchasePrice);
  const paid = purchaseCosts ? price.add(toMoney(purchaseCosts)) : price;
  return paid.amount > 0 ? toMoney(gain).ratio(paid) * 100 : null;
}
