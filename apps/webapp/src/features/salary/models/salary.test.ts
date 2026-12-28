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
      pensionType: 'reliefAtSource',
      pensionValue: 5,
      studentLoanPlan: 'plan1',
    });

    expect(result).toMatchObject({
      pensionDeduction: 1500,
      totalIncomeTax: 3486,
      totalNI: 1394.4,
      studentLoanDeduction: 450.9,
      pensionTaxRelief: 300,
      totalDeductions: 6831.3,
      takeHomeAnnual: 23168.7,
      takeHomeMonthly: 1930.73,
      takeHomeWeekly: 445.55,
    });
  });

  it('rounds half pennies up', () => {
    // The top band is £105,577.75 at 2%, which is exactly £2,111.555
    const result = calculateSalary({ ...values, grossIncome: 155_847.75 });

    expect(result.niBands.at(-1)?.taxDue).toBe(2111.56);
    expect(result.totalNI).toBe(5127.56);
  });

  it('calculates each band from an exact amount', () => {
    // The top band is £2,008.90 at 45%, which is exactly £904.005
    const result = calculateSalary({ ...values, grossIncome: 118_099.9 });

    expect(result.totalIncomeTax).toBe(38392.01);
  });

  it('returns zeros without an income', () => {
    expect(calculateSalary({ ...values, grossIncome: 0 })).toMatchObject({
      totalDeductions: 0,
      takeHomeAnnual: 0,
    });
  });
});
