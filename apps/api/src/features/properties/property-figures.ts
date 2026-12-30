import { addExact, subtractExact } from 'src/utils/exact-decimal';
import type { Property } from './entities/property.entity';

export interface MoneyValue {
  amount: number;
  currency: string;
}

/** Joins the two columns of a money value. PostgreSQL decimals are strings. */
export function toMoneyValue(
  amount: number | string | null | undefined,
  currency: string | null | undefined,
): MoneyValue | null {
  return amount == null || currency == null
    ? null
    : { amount: Number(amount), currency };
}

export interface PropertyFigures {
  isSold: boolean;
  /** The latest valuation, or the purchase price without one. */
  currentValue: MoneyValue;
  /** The day of the current value, if known. */
  valuedOn: string | null;
  /** What is still owed on the linked mortgages: positive is debt. */
  mortgageDebt: MoneyValue;
  /** The current value without the debt; null once sold. */
  equity: MoneyValue | null;
  /** The value, or the sale price once sold, over the price and its costs. */
  gain: MoneyValue | null;
}

/**
 * The figures worked out from a property with its valuations and mortgages
 * loaded. They are all in one currency, which `PropertiesService` ensures.
 */
export function getPropertyFigures(property: Property): PropertyFigures {
  const purchasePrice = toMoneyValue(
    property.purchase_price_amount,
    property.purchase_price_currency,
  );
  const salePrice = toMoneyValue(
    property.sale_price_amount,
    property.sale_price_currency,
  );
  const latest = property.valuations.reduce<
    Property['valuations'][number] | null
  >(
    (newest, valuation) =>
      newest && newest.date >= valuation.date ? newest : valuation,
    null,
  );
  const currentValue = latest
    ? toMoneyValue(latest.amount, latest.currency)
    : purchasePrice;
  if (!currentValue) {
    throw new Error(`Property ${property.id} has no value`);
  }

  const { currency } = currentValue;
  const isSold = property.sale_date !== null;
  // A bank sync can change the currency of a linked mortgage. It can't be
  // subtracted then without an exchange rate.
  const debt = property.mortgages
    .filter((mortgage) => mortgage.currency.toUpperCase() === currency)
    .reduce((total, { balance }) => subtractExact(total, balance), 0);
  const finalValue = salePrice ?? currentValue;

  return {
    isSold,
    currentValue,
    valuedOn: latest ? latest.date : property.purchase_date,
    // Adding 0 turns -0 into 0.
    mortgageDebt: { amount: debt + 0, currency },
    equity: isSold
      ? null
      : { amount: subtractExact(currentValue.amount, debt), currency },
    gain: purchasePrice && {
      amount: subtractExact(
        finalValue.amount,
        addExact(purchasePrice.amount, property.purchase_costs_amount ?? 0),
      ),
      currency,
    },
  };
}
