import { describe, expect, it } from 'vitest';
import { calculateSalary, type SalaryValues } from './salary';

const values: SalaryValues = {
  grossIncome: 30_000,
  incomeFrequency: 'annual',
  isScotland: false,
  pensionType: 'none',
  pensionMode: 'percentage',
  pensionValue: 0,
  studentLoanPlan: 'none',
};

describe('calculateSalary', () => {
  it('calculates deductions and take-home pay', () => {
    const result = calculateSalary({
      ...values,
      pensionType: 'salaryScrifice',
      pensionValue: 5,
    });

    expect(result).toMatchObject({
      pensionDeduction: 1500,
      totalIncomeTax: 3186,
      totalNI: 1274.4,
      totalDeductions: 5960.4,
      takeHomeAnnual: 24039.6,
      takeHomeMonthly: 2003.3,
      takeHomeWeekly: 462.3,
    });
  });

  it('rounds half pennies up', () => {
    // The top band is £105,577.75 at 2%, which is exactly £2,111.555
    const result = calculateSalary({ ...values, grossIncome: 155_847.75 });

    expect(result.niBands.at(-1)?.taxDue).toBe(2111.56);
    expect(result.totalNI).toBe(5127.56);
  });

  it('calculates each band from an exact amount', () => {
    // Taxing the top band's 90p at 45% ends in half a penny. Checked in whole
    // pennies from the band's own amount, wherever the band starts.
    const result = calculateSalary({ ...values, grossIncome: 127_148.9 });
    const { rate, taxableAmount, taxDue } = result.incomeTaxBands.at(-1)!;
    const pennies = Math.round(taxableAmount * 100);

    expect(rate).toBe(45);
    expect(taxableAmount).toBe(pennies / 100);
    expect(taxDue).toBe(Math.round((pennies * rate) / 100) / 100);
  });

  it('returns zeros without an income', () => {
    expect(calculateSalary({ ...values, grossIncome: 0 })).toMatchObject({
      totalDeductions: 0,
      takeHomeAnnual: 0,
    });
  });
});
