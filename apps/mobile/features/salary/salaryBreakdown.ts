import {
  TAX_BAND_LABELS,
  type IncomeFrequency,
  type SalaryResult,
} from '@guallet/calculators';
import { Money } from '@guallet/money';

export type BreakdownRow = {
  id: string;
  label: string;
  amount: string;
  kind: 'total' | 'deduction' | 'band';
};

const PERIODS_PER_YEAR: Record<IncomeFrequency, number> = {
  annual: 1,
  monthly: 12,
  weekly: 52,
};

export const formatPounds = (amount: number): string =>
  Money.fromCurrencyCode({ amount, currencyCode: 'GBP' }).format({
    locale: 'en-GB',
  });

/** From the gross income to the pay, with each deduction and its tax bands. */
export function getSalaryBreakdown(
  result: SalaryResult,
  frequency: IncomeFrequency,
): BreakdownRow[] {
  const inPeriod = (annual: number) =>
    formatPounds(annual / PERIODS_PER_YEAR[frequency]);
  const total = (label: string, amount: number): BreakdownRow => ({
    id: label,
    label,
    amount: inPeriod(amount),
    kind: 'total',
  });
  const deduction = (label: string, amount: number): BreakdownRow => ({
    id: label,
    label,
    amount: `−${inPeriod(amount)}`,
    kind: 'deduction',
  });
  const bands = (results: SalaryResult['incomeTaxBands']): BreakdownRow[] =>
    results.map(({ band, rate, taxDue }) => ({
      id: band,
      label: TAX_BAND_LABELS[band].replace('{{rate}}', `${rate}%`),
      amount: `−${inPeriod(taxDue)}`,
      kind: 'band',
    }));

  const rows = [total('Gross income', result.grossAnnual)];
  if (result.pensionDeduction > 0) {
    rows.push(deduction('Pension contribution', result.pensionDeduction));
  }
  rows.push(
    deduction('Income tax', result.totalIncomeTax),
    ...bands(result.incomeTaxBands),
    deduction('National Insurance', result.totalNI),
    ...bands(result.niBands),
  );
  if (result.studentLoanDeduction > 0) {
    rows.push(deduction('Student loan', result.studentLoanDeduction));
  }
  rows.push(total('Take-home pay', result.takeHomeAnnual));
  return rows;
}
