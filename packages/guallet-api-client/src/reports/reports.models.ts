export type CashflowDataDto = {
  year: number;
  totalTransactions: number;
  data: CategoryDataRowDto[];
};

export type CategoryDataRowDto = {
  categoryId: string | null;
  categoryName: string;
  isParent: boolean;
  totalTransactions: number;
  values: string[];
  subcategories: SubCategoryDataRow[];
};

export type SubCategoryDataRow = {
  categoryId: string;
  categoryName: string;
  totalTransactions: number;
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
