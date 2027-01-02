import { AppScreen } from '@/components/layout/AppScreen';
import { InstitutionText } from '@/features/institutions/components/InstitutionUi';
import { KeyboardAwareScrollView, useTheme } from '@guallet/luna-mobile';
import { SalaryForm } from './SalaryForm';

export function SalaryCalculatorScreen() {
  const { spacing } = useTheme();
  return (
    <AppScreen headerTitle="Salary calculator">
      <KeyboardAwareScrollView
        contentContainerStyle={{ gap: spacing.md, padding: spacing.md }}
        keyboardShouldPersistTaps="handled"
      >
        <SalaryForm />
        <InstitutionText secondary>
          Based on 2026/27 UK tax rates. Assumes PAYE employment. This is a
          guide only: consult HMRC or a tax adviser for definitive figures.
        </InstitutionText>
      </KeyboardAwareScrollView>
    </AppScreen>
  );
}
