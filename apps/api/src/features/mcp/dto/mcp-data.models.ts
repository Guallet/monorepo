/**
 * Response shapes for the internal MCP data endpoints. Money amounts are
 * decimal strings in the transaction or account currency, signed so that
 * negative values are money out.
 */
export interface McpProfile {
  id: string;
  name: string;
  email: string;
  defaultCurrency: string | null;
}

export interface McpAccount {
  id: string;
  name: string;
  type: string;
  balance: string;
  currency: string;
  institution: string | null;
}

export interface McpCategory {
  id: string;
  name: string;
  parentId: string | null;
}

export interface McpTransaction {
  id: string;
  date: string;
  description: string | null;
  notes: string | null;
  amount: string;
  currency: string;
  account: { id: string; name: string };
  category: { id: string; name: string } | null;
}

export interface McpTransactionPage {
  items: McpTransaction[];
  total: number;
  limit: number;
  offset: number;
}

export interface McpSummaryRow {
  month?: string;
  category?: { id: string; name: string } | null;
  currency: string;
  income: string;
  spending: string;
  transactionCount: number;
}

export interface McpSummary {
  startDate: string;
  endDate: string;
  groupBy: string;
  rows: McpSummaryRow[];
}

export interface McpBudget {
  id: string;
  name: string;
  amount: string;
  currency: string;
  categories: { id: string; name: string }[];
  month: string;
  spent: string;
}

export interface McpSavingGoal {
  id: string;
  name: string;
  description: string | null;
  targetAmount: string;
  currency: string;
  targetDate: string | null;
  priority: number | null;
  accountIds: string[];
}

export interface McpRegularPayment {
  id: string;
  name: string;
  type: string;
  amount: string;
  currency: string;
  cadence: string;
  startDate: string | null;
  category: { id: string; name: string } | null;
}

/** Without the address and the notes, which stay in Guallet. */
export interface McpProperty {
  id: string;
  name: string;
  /** Of every amount below. */
  currency: string;
  currentValue: string;
  valuedOn: string | null;
  purchaseDate: string | null;
  purchasePrice: string | null;
  purchaseCosts: string | null;
  saleDate: string | null;
  salePrice: string | null;
  gain: string | null;
  /** Null, as the equity, when a mortgage is in another currency. */
  mortgageDebt: string | null;
  equity: string | null;
  mortgageAccountIds: string[];
}
