import { Currency, Money } from '@guallet/money';
import { sumMoney } from '@/utils/sumMoney';

export type IncomeFrequency = 'annual' | 'monthly' | 'weekly';
export type PensionType = 'none' | 'salaryScrifice' | 'reliefAtSource';
export type PensionMode = 'percentage' | 'fixed';
export type StudentLoanPlan =
  | 'none'
  | 'plan1'
  | 'plan2'
  | 'plan4'
  | 'plan5'
  | 'postgrad';

export interface SalaryValues {
  grossIncome: number;
  incomeFrequency: IncomeFrequency;
  isScotland: boolean;
  pensionType: PensionType;
  pensionMode: PensionMode;
  pensionValue: number;
  studentLoanPlan: StudentLoanPlan;
}

export type TaxBandName =
  | 'basic'
  | 'higher'
  | 'additional'
  | 'starter'
  | 'intermediate'
  | 'advanced'
  | 'top'
  | 'niStandard'
  | 'niUpper';

/** English names. Those of each language are under `screens.tools.salary.breakdown.bands.*`. */
export const TAX_BAND_LABELS: Record<TaxBandName, string> = {
  basic: 'Basic rate ({{rate}})',
  higher: 'Higher rate ({{rate}})',
  additional: 'Additional rate ({{rate}})',
  starter: 'Starter rate ({{rate}})',
  intermediate: 'Intermediate rate ({{rate}})',
  advanced: 'Advanced rate ({{rate}})',
  top: 'Top rate ({{rate}})',
  niStandard: 'NI Standard rate ({{rate}})',
  niUpper: 'NI Upper earnings ({{rate}})',
};

export interface TaxBandResult {
  band: TaxBandName;
  rate: number;
  taxableAmount: number;
  taxDue: number;
}

export interface SalaryResult {
  grossAnnual: number;
  personalAllowance: number;
  /** What comes out of the pay, without any relief HMRC adds. */
  pensionDeduction: number;
  taxableIncome: number;
  incomeTaxBands: TaxBandResult[];
  totalIncomeTax: number;
  niBands: TaxBandResult[];
  totalNI: number;
  studentLoanDeduction: number;
  totalDeductions: number;
  takeHomeAnnual: number;
  takeHomeMonthly: number;
  takeHomeWeekly: number;
  /** What HMRC adds to the pension with relief at source. */
  pensionTaxRelief: number;
}

// 2026/27 rates, from
// https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027
const PERSONAL_ALLOWANCE = 12_570;
const PA_TAPER_THRESHOLD = 100_000;
const PA_ZERO_AT = 125_140;
const NI_PRIMARY_THRESHOLD = 12_570;
const NI_UPPER_EARNINGS_LIMIT = 50_270;

/** Limits apply to taxable income, after the personal allowance. */
interface RateBand {
  min: number;
  max: number | null;
  rate: number;
  band: TaxBandName;
}

const ENGLAND_TAX_BANDS: RateBand[] = [
  { min: 0, max: 37_700, rate: 20, band: 'basic' },
  { min: 37_700, max: 125_140, rate: 40, band: 'higher' },
  { min: 125_140, max: null, rate: 45, band: 'additional' },
];

const SCOTLAND_TAX_BANDS: RateBand[] = [
  { min: 0, max: 3_967, rate: 19, band: 'starter' },
  { min: 3_967, max: 16_956, rate: 20, band: 'basic' },
  { min: 16_956, max: 31_092, rate: 21, band: 'intermediate' },
  { min: 31_092, max: 62_430, rate: 42, band: 'higher' },
  { min: 62_430, max: 125_140, rate: 45, band: 'advanced' },
  { min: 125_140, max: null, rate: 48, band: 'top' },
];

const NI_BANDS: RateBand[] = [
  {
    min: NI_PRIMARY_THRESHOLD,
    max: NI_UPPER_EARNINGS_LIMIT,
    rate: 8,
    band: 'niStandard',
  },
  {
    min: NI_UPPER_EARNINGS_LIMIT,
    max: null,
    rate: 2,
    band: 'niUpper',
  },
];

interface StudentLoanConfig {
  threshold: number;
  rate: number;
}

const STUDENT_LOAN_PLANS: Record<
  Exclude<StudentLoanPlan, 'none'>,
  StudentLoanConfig
> = {
  plan1: { threshold: 26_900, rate: 0.09 },
  plan2: { threshold: 29_385, rate: 0.09 },
  plan4: { threshold: 33_795, rate: 0.09 },
  plan5: { threshold: 25_000, rate: 0.09 },
  postgrad: { threshold: 21_000, rate: 0.06 },
};

const GBP = Currency.fromISOCode('GBP');

function gbp(amount: number): Money {
  return Money.from({ amount, currency: GBP });
}

/** The part of an amount above a threshold, or zero */
function amountAbove(amount: number, threshold: number): number {
  return Math.max(0, gbp(amount).subtract(gbp(threshold)).amount);
}

export function normalizeToAnnual(
  income: number,
  frequency: IncomeFrequency,
): number {
  if (frequency === 'monthly') return income * 12;
  if (frequency === 'weekly') return income * 52;
  return income;
}

function computePersonalAllowance(grossAnnual: number): number {
  if (grossAnnual <= PA_TAPER_THRESHOLD) return PERSONAL_ALLOWANCE;
  if (grossAnnual >= PA_ZERO_AT) return 0;
  const reduction = Math.floor((grossAnnual - PA_TAPER_THRESHOLD) / 2);
  return Math.max(0, PERSONAL_ALLOWANCE - reduction);
}

/** The full contribution, including any relief HMRC adds. */
function computePensionContribution(
  values: SalaryValues,
  grossAnnual: number,
): number {
  if (values.pensionType === 'none' || values.pensionValue <= 0) return 0;
  if (values.pensionMode === 'percentage') {
    return gbp(grossAnnual).percent(values.pensionValue).round().amount;
  }
  // fixed is already annual (user enters monthly value? No — per plan it's annual)
  return Math.min(values.pensionValue, grossAnnual);
}

function applyTaxBands(
  taxableIncome: number,
  bands: RateBand[],
): TaxBandResult[] {
  return bands
    .map((band) => {
      const bandMax = band.max ?? Infinity;
      const taxableAmount = amountAbove(
        Math.min(taxableIncome, bandMax),
        band.min,
      );
      const taxDue = gbp(taxableAmount).percent(band.rate).round().amount;
      return { band: band.band, rate: band.rate, taxableAmount, taxDue };
    })
    .filter((b) => b.taxableAmount > 0);
}

function applyNIBands(grossAnnual: number): TaxBandResult[] {
  return NI_BANDS.map((band) => {
    const bandMax = band.max ?? Infinity;
    const taxableAmount = amountAbove(Math.min(grossAnnual, bandMax), band.min);
    const taxDue = gbp(taxableAmount).percent(band.rate).round().amount;
    return { band: band.band, rate: band.rate, taxableAmount, taxDue };
  }).filter((b) => b.taxableAmount > 0);
}

export function calculateSalary(values: SalaryValues): SalaryResult {
  const grossAnnual = gbp(
    Math.max(0, normalizeToAnnual(values.grossIncome, values.incomeFrequency)),
  ).round().amount;

  const pensionContribution = computePensionContribution(values, grossAnnual);

  // Relief at source: the employee pays the contribution less basic rate tax,
  // and the pension provider claims the rest from HMRC. The rate is 20% in
  // Scotland too. See
  // https://www.gov.uk/hmrc-internal-manuals/pensions-tax-manual/ptm044220
  const pensionTaxRelief =
    values.pensionType === 'reliefAtSource'
      ? gbp(pensionContribution).percent(20).round().amount
      : 0;
  const pensionDeduction = amountAbove(pensionContribution, pensionTaxRelief);

  // Salary sacrifice: pension reduces the gross before tax & NI
  const isSacrifice = values.pensionType === 'salaryScrifice';
  const grossForTax = isSacrifice
    ? amountAbove(grossAnnual, pensionDeduction)
    : grossAnnual;
  const grossForNI = isSacrifice
    ? amountAbove(grossAnnual, pensionDeduction)
    : grossAnnual;

  const personalAllowance = computePersonalAllowance(grossForTax);
  const taxableIncome = amountAbove(grossForTax, personalAllowance);

  const taxBands = values.isScotland ? SCOTLAND_TAX_BANDS : ENGLAND_TAX_BANDS;
  const incomeTaxBands = applyTaxBands(taxableIncome, taxBands);
  const totalIncomeTax = sumMoney(
    incomeTaxBands.map((b) => b.taxDue),
    'GBP',
  ).amount;

  const niBands = applyNIBands(grossForNI);
  const totalNI = sumMoney(
    niBands.map((b) => b.taxDue),
    'GBP',
  ).amount;

  let studentLoanDeduction = 0;
  if (values.studentLoanPlan !== 'none') {
    const plan = STUDENT_LOAN_PLANS[values.studentLoanPlan];
    studentLoanDeduction = gbp(amountAbove(grossAnnual, plan.threshold))
      .multiply(plan.rate)
      .round().amount;
  }

  const totalDeductions = sumMoney(
    [totalIncomeTax, totalNI, studentLoanDeduction, pensionDeduction],
    'GBP',
  ).round();

  const takeHomeAnnual = gbp(grossAnnual).subtract(totalDeductions).round();

  return {
    grossAnnual,
    personalAllowance,
    pensionDeduction,
    taxableIncome,
    incomeTaxBands,
    totalIncomeTax,
    niBands,
    totalNI,
    studentLoanDeduction,
    totalDeductions: totalDeductions.amount,
    takeHomeAnnual: takeHomeAnnual.amount,
    takeHomeMonthly: takeHomeAnnual.divide(12).round().amount,
    takeHomeWeekly: takeHomeAnnual.divide(52).round().amount,
    pensionTaxRelief,
  };
}
