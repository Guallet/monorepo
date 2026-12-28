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
    // The 45% band is £2,008.90, which is exactly £904.005
    const result = calculateSalary({ ...values, grossIncome: 127_148.9 });

    expect(result.incomeTaxBands).toMatchObject([
      { rate: 20, taxableAmount: 37_700, taxDue: 7540 },
      { rate: 40, taxableAmount: 87_440, taxDue: 34_976 },
      { rate: 45, taxableAmount: 2008.9, taxDue: 904.01 },
    ]);
  });

  it('only charges 45% above £125,140', () => {
    const result = calculateSalary({ ...values, grossIncome: 118_099.9 });

    expect(result.incomeTaxBands.map((band) => band.rate)).toEqual([20, 40]);
    expect(result.totalIncomeTax).toBe(38_291.56);
  });

  it('uses the Scottish bands', () => {
    const result = calculateSalary({
      ...values,
      grossIncome: 50_000,
      isScotland: true,
    });

    expect(result.incomeTaxBands).toMatchObject([
      { rate: 19, taxableAmount: 2827, taxDue: 537.13 },
      { rate: 20, taxableAmount: 12_094, taxDue: 2418.8 },
      { rate: 21, taxableAmount: 16_171, taxDue: 3395.91 },
      { rate: 42, taxableAmount: 6338, taxDue: 2661.96 },
    ]);
  });

  it.each([
    ['plan1', 25_500, 0],
    ['plan1', 30_000, 354.15],
    ['plan2', 35_000, 587.7],
    ['plan4', 35_000, 202.95],
    ['plan5', 35_000, 900],
    ['postgrad', 35_000, 840],
  ] as const)(
    'repays a %s loan on an income of %d',
    (studentLoanPlan, grossIncome, expected) => {
      expect(
        calculateSalary({ ...values, grossIncome, studentLoanPlan })
          .studentLoanDeduction,
      ).toBe(expected);
    },
  );

  it('splits a relief at source contribution between pay and HMRC', () => {
    const result = calculateSalary({
      ...values,
      pensionType: 'reliefAtSource',
      pensionValue: 5,
    });

    // 5% is £1,500 in total: £1,200 from the pay and £300 from HMRC
    expect(result).toMatchObject({
      pensionDeduction: 1200,
      pensionTaxRelief: 300,
      totalIncomeTax: 3486,
      totalDeductions: 6080.4,
      takeHomeAnnual: 23_919.6,
    });
  });

  it('splits a fixed relief at source contribution the same way', () => {
    const result = calculateSalary({
      ...values,
      pensionType: 'reliefAtSource',
      pensionMode: 'fixed',
      pensionValue: 3001,
    });

    expect(result.pensionTaxRelief).toBe(600.2);
    expect(result.pensionDeduction).toBe(2400.8);
  });

  it('returns zeros without an income', () => {
    expect(calculateSalary({ ...values, grossIncome: 0 })).toMatchObject({
      totalDeductions: 0,
      takeHomeAnnual: 0,
    });
  });
});
