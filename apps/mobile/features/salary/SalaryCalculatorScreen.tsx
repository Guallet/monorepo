import { AppScreen } from '@/components/layout/AppScreen';
import { InstitutionText } from '@/features/institutions/components/InstitutionUi';
import { calculateSalary } from '@guallet/calculators';
import { KeyboardAwareScrollView, useTheme } from '@guallet/luna-mobile';
import { useState } from 'react';
import { SalaryForm } from './SalaryForm';
import { SalaryResults } from './SalaryResults';
import { DEFAULT_SALARY_INPUT, parseSalaryInput } from './salaryInput';

export function SalaryCalculatorScreen() {
  const { spacing } = useTheme();
  const [input, setInput] = useState(DEFAULT_SALARY_INPUT);
  const { values, errors } = parseSalaryInput(input);

  return (
    <AppScreen headerTitle="Salary calculator">
      <KeyboardAwareScrollView
        contentContainerStyle={{ gap: spacing.md, padding: spacing.md }}
        keyboardShouldPersistTaps="handled"
      >
        <SalaryForm
          errors={errors}
          input={input}
          onChange={(change) =>
            setInput((current) => ({ ...current, ...change }))
          }
        />
        {values && <SalaryResults result={calculateSalary(values)} />}
        {!values && (
          <InstitutionText secondary>
            Correct the amounts above to see your take-home pay.
          </InstitutionText>
        )}
        <InstitutionText secondary>
          Based on 2026/27 UK tax rates. Assumes PAYE employment. This is a
          guide only: consult HMRC or a tax adviser for definitive figures.
        </InstitutionText>
      </KeyboardAwareScrollView>
    </AppScreen>
  );
}
