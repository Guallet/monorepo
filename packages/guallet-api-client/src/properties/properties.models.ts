/** An amount with its currency. Build a `Money` of `@guallet/money` from it. */
export type MoneyDto = {
  amount: number;
  /** ISO 4217 code. */
  currency: string;
};

/** Days are `YYYY-MM-DD` strings. All amounts are in one currency. */
export type PropertyDto = {
  id: string;
  name: string;
  address: string | null;
  notes: string | null;
  purchaseDate: string | null;
  purchasePrice: MoneyDto | null;
  /** Fees and taxes paid when buying. */
  purchaseCosts: MoneyDto | null;
  /** Null while the property is owned. */
  saleDate: string | null;
  salePrice: MoneyDto | null;
  /** The latest valuation, or the purchase price without one since then. */
  currentValue: MoneyDto;
  valuedOn: string | null;
  /** Null without a purchase price. */
  gain: MoneyDto | null;
  /** Oldest first, one per day at most. */
  valuations: PropertyValuationDto[];
  mortgageIds: string[];
  // The API sends null for the debt to tokens without `accounts:read`. The apps
  // sign in with a session, which always gets it.
  /** What is still owed on the linked mortgages, as a positive amount. */
  mortgageDebt: MoneyDto;
  /** The current value minus the debt; null once sold. */
  equity: MoneyDto | null;
};

export type PropertyValuationDto = {
  date: string;
  value: MoneyDto;
};

/** Needs a purchase price or a valuation. */
export type CreatePropertyRequest = {
  name: string;
  address?: string | null;
  notes?: string | null;
  purchaseDate?: string | null;
  purchasePrice?: MoneyDto | null;
  purchaseCosts?: MoneyDto | null;
  valuation?: PropertyValuationDto | null;
  mortgageIds?: string[];
};

/** Omitted fields keep their value; null clears them. */
export type UpdatePropertyRequest = {
  name?: string;
  address?: string | null;
  notes?: string | null;
  purchaseDate?: string | null;
  purchasePrice?: MoneyDto | null;
  purchaseCosts?: MoneyDto | null;
  /** Send it together with the sale price; null for both undoes the sale. */
  saleDate?: string | null;
  salePrice?: MoneyDto | null;
  /** Replaces the linked mortgages. */
  mortgageIds?: string[];
};
