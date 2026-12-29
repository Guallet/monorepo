/** Filters for the money flow report. */
export interface MoneyFlowReportQuery {
  user_id: string;
  /** First calendar date to include (YYYY-MM-DD). */
  startDate: string;
  /** Last calendar date to include (YYYY-MM-DD). */
  endDate: string;
  /** Account IDs to include; all of the user's accounts when omitted. */
  accounts?: string[];
}

export interface MoneyFlowCategory {
  id: string;
  name: string;
}

export interface MoneyFlowRow {
  currency: string;
  category: MoneyFlowCategory | null;
  subcategory: MoneyFlowCategory | null;
  /** Gross inflow as an exact decimal string. */
  moneyIn: string;
  /** Gross outflow as an exact, unsigned decimal string. */
  moneyOut: string;
}

export interface MoneyFlowReport {
  rows: MoneyFlowRow[];
}
