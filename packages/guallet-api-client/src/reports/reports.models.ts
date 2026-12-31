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
