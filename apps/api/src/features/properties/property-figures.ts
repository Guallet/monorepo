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
  /** The latest valuation, or the purchase price without one since then. */
  currentValue: MoneyValue;
  /** The day of the current value, if known. */
  valuedOn: string | null;
  /**
   * What is still owed on the linked mortgages: positive is debt. Null when one
   * is in another currency, because the total is not known then.
   */
  mortgageDebt: MoneyValue | null;
  /** The current value without the debt; null once sold or without the debt. */
  equity: MoneyValue | null;
  /** The value, or the sale price once sold, over the price and its costs. */
  gain: MoneyValue | null;
}

/**
 * The figures worked out from a property with its valuations and mortgages
 * loaded. Its amounts are all in one currency, which `PropertiesService` ensures.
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
  // A valuation from before the purchase is history: the price paid is newer.
  const isPriceNewer =
    purchasePrice !== null &&
    property.purchase_date !== null &&
    latest !== null &&
    property.purchase_date > latest.date;
  const valuation = isPriceNewer ? null : latest;
  const currentValue = valuation
    ? toMoneyValue(valuation.amount, valuation.currency)
    : purchasePrice;
  if (!currentValue) {
    throw new Error(`Property ${property.id} has no value`);
  }

  const { currency } = currentValue;
  const isSold = property.sale_date !== null;
  // A bank sync can change the currency of a linked mortgage. It can't be
  // added then without an exchange rate.
  const debt = property.mortgages.every(
    (mortgage) => mortgage.currency.toUpperCase() === currency,
  )
    ? property.mortgages.reduce(
        (total, { balance }) => subtractExact(total, balance),
        0,
      )
    : null;
  const finalValue = salePrice ?? currentValue;

  return {
    isSold,
    currentValue,
    valuedOn: valuation ? valuation.date : property.purchase_date,
    // Adding 0 turns -0 into 0.
    mortgageDebt: debt === null ? null : { amount: debt + 0, currency },
    equity:
      isSold || debt === null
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
