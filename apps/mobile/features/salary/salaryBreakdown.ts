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
  isNegative: boolean;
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
  const total = (
    label: string,
    amount: string,
    isNegative = false,
  ): BreakdownRow => ({
    id: label,
    label,
    amount,
    isNegative,
    kind: 'total',
  });
  const deduction = (label: string, amount: number): BreakdownRow => ({
    id: label,
    label,
    amount: `−${inPeriod(amount)}`,
    isNegative: true,
    kind: 'deduction',
  });
  const bands = (results: SalaryResult['incomeTaxBands']): BreakdownRow[] =>
    results.map(({ band, rate, taxDue }) => ({
      id: band,
      label: TAX_BAND_LABELS[band].replace('{{rate}}', `${rate}%`),
      amount: `−${inPeriod(taxDue)}`,
      isNegative: true,
      kind: 'band',
    }));

  const rows = [total('Gross income', inPeriod(result.grossAnnual))];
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
  // Rounded once, so that it is the same amount as above the breakdown.
  const takeHome: Record<IncomeFrequency, number> = {
    annual: result.takeHomeAnnual,
    monthly: result.takeHomeMonthly,
    weekly: result.takeHomeWeekly,
  };
  rows.push(
    total(
      'Take-home pay',
      formatPounds(takeHome[frequency]),
      takeHome[frequency] < 0,
    ),
  );
  return rows;
}
