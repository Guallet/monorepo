import type { MoneyDto, PropertyDto } from '@guallet/api-client';
import { Money } from '@guallet/money';

/** What a number input holds: a string while empty or partly typed. */
export type AmountValue = number | string;

export function toMoney({ amount, currency }: MoneyDto): Money {
  return Money.fromCurrencyCode({ amount, currencyCode: currency });
}

/** The amount of an input as money, or null when it is empty. */
export function toMoneyDto(
  value: AmountValue,
  currency: string,
): MoneyDto | null {
  if (value === '') return null;
  return { amount: Number(value), currency };
}

/** What the user gets for the property, or its value while they own it. */
export function propertyWorth(property: PropertyDto): MoneyDto {
  return property.salePrice ?? property.currentValue;
}

/** Share of the value still owed on the mortgages; null for a worthless one. */
export function loanToValue(property: PropertyDto): number | null {
  if (property.currentValue.amount <= 0) return null;
  return (
    toMoney(property.mortgageDebt).ratio(toMoney(property.currentValue)) * 100
  );
}

/** The gain against everything paid; null without a price to compare to. */
export function gainPercentage(property: PropertyDto): number | null {
  const { gain, purchasePrice, purchaseCosts } = property;
  if (!gain || !purchasePrice) return null;
  const price = toMoney(purchasePrice);
  const paid = purchaseCosts ? price.add(toMoney(purchaseCosts)) : price;
  return paid.amount > 0 ? toMoney(gain).ratio(paid) * 100 : null;
}
