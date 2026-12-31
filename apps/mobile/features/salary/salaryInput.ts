import type { SalaryValues } from '@guallet/calculators';

/** What the user chose, with the amounts as they were typed. */
export type SalaryInput = Omit<SalaryValues, 'grossIncome' | 'pensionValue'> & {
  grossIncome: string;
  pensionValue: string;
};

export interface ParsedSalaryInput {
  /** Null while there is something to correct. */
  values: SalaryValues | null;
  errors: { grossIncome?: string; pensionValue?: string };
}

export const DEFAULT_SALARY_INPUT: SalaryInput = {
  grossIncome: '35,000',
  incomeFrequency: 'annual',
  isScotland: false,
  pensionType: 'none',
  pensionMode: 'percentage',
  pensionValue: '',
  studentLoanPlan: 'none',
};

const MAX_POUNDS = 1_000_000_000;

/** Writes the thousands separators of whole pounds: "35000" is "35,000". */
export function groupPounds(text: string): string {
  if (!/^[\d,]*$/.test(text)) return text;
  return text.replaceAll(',', '').replaceAll(/\B(?=(\d{3})+$)/g, ',');
}

function parsePounds(text: string): number | null {
  const value = text.trim();
  if (!/^\d[\d,]*$/.test(value) || groupPounds(value) !== value) return null;
  const pounds = Number(value.replaceAll(',', ''));
  return pounds <= MAX_POUNDS ? pounds : null;
}

/** The decimal key of the phone can be a comma. */
function parsePercentage(text: string): number | null {
  const value = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const percentage = Number(value);
  return percentage <= 100 ? percentage : null;
}

export function parseSalaryInput(input: SalaryInput): ParsedSalaryInput {
  const errors: ParsedSalaryInput['errors'] = {};
  const grossIncome = parsePounds(input.grossIncome);
  if (grossIncome === null) {
    errors.grossIncome =
      'Enter an income in whole pounds, up to one billion, such as 35,000.';
  }

  let pensionValue: number | null = 0;
  if (input.pensionType !== 'none') {
    if (input.pensionMode === 'percentage') {
      pensionValue = parsePercentage(input.pensionValue);
      if (pensionValue === null) {
        errors.pensionValue = 'Enter a percentage between 0 and 100.';
      }
    } else {
      pensionValue = parsePounds(input.pensionValue);
      if (pensionValue === null) {
        errors.pensionValue =
          'Enter a yearly amount in whole pounds, such as 3,000.';
      }
    }
  }

  if (grossIncome === null || pensionValue === null) {
    return { values: null, errors };
  }
  return { values: { ...input, grossIncome, pensionValue }, errors };
}
