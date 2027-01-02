export type CashflowDataDto = {
  year: number;
  totalTransactions: number;
  /** The rows of each currency. Add up only those of the same currency. */
  data: CategoryDataRowDto[];
};

export type CategoryDataRowDto = {
  /** Currency of the values, also in the subcategories. */
  currency: string;
  categoryId: string | null;
  categoryName: string;
  isParent: boolean;
  totalTransactions: number;
  /** The total of each month, from January to December. */
  values: string[];
  subcategories: SubCategoryDataRow[];
};

export type SubCategoryDataRow = {
  categoryId: string;
  categoryName: string;
  totalTransactions: number;
  /** The total of each month, from January to December. */
  values: string[];
};

export type MonthlyReportRequest = {
  year: number;
  /** Calendar month, 1–12, in UTC. */
  month: number;
  accounts?: string[];
  /** Selected categories and their descendants. Omit for all. */
  categories?: string[];
};

export type MonthlyReportCategoryDto = {
  categoryId: string | null;
  categoryName: string;
  parentId: string | null;
  /** Gross positive amounts assigned directly to this category. */
  income: string;
  /** Magnitude of negative amounts assigned directly to this category. */
  expenses: string;
  transactionCount: number;
};

export type MonthlyReportCurrencyDto = {
  currency: string;
  income: string;
  expenses: string;
  net: string;
  transactionCount: number;
  categories: MonthlyReportCategoryDto[];
};

export type MonthlyReportDto = {
  year: number;
  month: number;
  currencies: MonthlyReportCurrencyDto[];
  /** Matching transactions left out because their currency is unsupported. */
  excludedTransactionCount: number;
  /** Unsupported currency codes of the excluded transactions. */
  excludedCurrencies: string[];
};

export type MoneyFlowFilters = {
  /** First calendar date to include (YYYY-MM-DD). */
  startDate: string;
  /** Last calendar date to include (YYYY-MM-DD). */
  endDate: string;
  accounts?: string[];
};

export type MoneyFlowCategoryDto = {
  id: string;
  name: string;
};

export type MoneyFlowAmountDto = {
  amount: number;
  currency: string;
};

export type MoneyFlowRowDto = {
  currency: string;
  category: MoneyFlowCategoryDto | null;
  subcategory: MoneyFlowCategoryDto | null;
  moneyIn: MoneyFlowAmountDto;
  /** Gross outflow as an unsigned amount. */
  moneyOut: MoneyFlowAmountDto;
};

export type MoneyFlowReportDto = {
  rows: MoneyFlowRowDto[];
};
