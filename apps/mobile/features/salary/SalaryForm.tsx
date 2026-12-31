import { SelectionSheet } from '@/components/ui/SelectionSheet';
import {
  InstitutionButton,
  InstitutionCard,
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import type {
  IncomeFrequency,
  PensionMode,
  PensionType,
  StudentLoanPlan,
} from '@guallet/calculators';
import { TextInput, useTheme } from '@guallet/luna-mobile';
import { useState } from 'react';
import { Keyboard, Switch, View } from 'react-native';
import { OptionGroup } from './OptionGroup';
import {
  groupPounds,
  type ParsedSalaryInput,
  type SalaryInput,
} from './salaryInput';

export const frequencyOptions: { value: IncomeFrequency; label: string }[] = [
  { value: 'annual', label: 'Annual' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'weekly', label: 'Weekly' },
];
const pensionTypes: { value: PensionType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'salaryScrifice', label: 'Salary sacrifice' },
  { value: 'reliefAtSource', label: 'Relief at source' },
];
const pensionModes: { value: PensionMode; label: string }[] = [
  { value: 'percentage', label: '% of income' },
  { value: 'fixed', label: '£ per year' },
];
const studentLoanPlans: { id: StudentLoanPlan; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'plan1', label: 'Plan 1 (pre-2012)' },
  { id: 'plan2', label: 'Plan 2 (post-2012 England/Wales)' },
  { id: 'plan4', label: 'Plan 4 (Scotland)' },
  { id: 'plan5', label: 'Plan 5 (from 2023)' },
  { id: 'postgrad', label: 'Postgraduate loan' },
];

interface SalaryFormProps {
  input: SalaryInput;
  errors: ParsedSalaryInput['errors'];
  onChange: (change: Partial<SalaryInput>) => void;
}

export function SalaryForm({
  input,
  errors,
  onChange,
}: Readonly<SalaryFormProps>) {
  const { spacing } = useTheme();
  const [isLoanSheetOpen, setIsLoanSheetOpen] = useState(false);
  const loanLabel = studentLoanPlans.find(
    ({ id }) => id === input.studentLoanPlan,
  )?.label;

  return (
    <InstitutionCard>
      <TextInput
        accessibilityHint={errors.grossIncome}
        accessibilityLabel="Gross income in pounds"
        error={errors.grossIncome}
        keyboardType="number-pad"
        label="Gross income (£)"
        onChangeText={(text) => onChange({ grossIncome: groupPounds(text) })}
        value={input.grossIncome}
      />
      <OptionGroup
        label="Income frequency"
        onChange={(incomeFrequency) => onChange({ incomeFrequency })}
        options={frequencyOptions}
        value={input.incomeFrequency}
      />
      <View style={[institutionStyles.row, { gap: spacing.md }]}>
        <View style={institutionStyles.copy}>
          <InstitutionText>I pay Scottish income tax</InstitutionText>
        </View>
        <Switch
          accessibilityLabel="I pay Scottish income tax"
          onValueChange={(isScotland) => onChange({ isScotland })}
          value={input.isScotland}
        />
      </View>

      <InstitutionText>Pension contribution</InstitutionText>
      <OptionGroup
        label="Pension contribution"
        onChange={(pensionType) => onChange({ pensionType })}
        options={pensionTypes}
        value={input.pensionType}
      />
      {input.pensionType !== 'none' && (
        <>
          <OptionGroup
            label="Contribution in"
            // 5% and £5 have nothing to do with each other.
            onChange={(pensionMode) => {
              if (pensionMode === input.pensionMode) return;
              onChange({ pensionMode, pensionValue: '' });
            }}
            options={pensionModes}
            value={input.pensionMode}
          />
          {input.pensionMode === 'percentage' && (
            <TextInput
              accessibilityHint={errors.pensionValue}
              accessibilityLabel="Contribution as a percentage"
              error={errors.pensionValue}
              keyboardType="decimal-pad"
              onChangeText={(pensionValue) => onChange({ pensionValue })}
              placeholder="For example, 5"
              value={input.pensionValue}
            />
          )}
          {input.pensionMode === 'fixed' && (
            <TextInput
              accessibilityHint={errors.pensionValue}
              accessibilityLabel="Contribution in pounds per year"
              error={errors.pensionValue}
              keyboardType="number-pad"
              onChangeText={(text) =>
                onChange({ pensionValue: groupPounds(text) })
              }
              placeholder="For example, 3,000"
              value={input.pensionValue}
            />
          )}
          {input.pensionType === 'reliefAtSource' && (
            <InstitutionText secondary>
              Enter the full contribution, including the tax relief HMRC adds.
            </InstitutionText>
          )}
        </>
      )}

      <InstitutionText>Student loan repayment</InstitutionText>
      <InstitutionButton
        accessibilityLabel={`Student loan repayment: ${loanLabel}`}
        onClick={() => {
          Keyboard.dismiss();
          setIsLoanSheetOpen(true);
        }}
        variant="outline"
      >
        {loanLabel}
      </InstitutionButton>
      <SelectionSheet
        onClose={() => setIsLoanSheetOpen(false)}
        onSelect={(id) => onChange({ studentLoanPlan: id as StudentLoanPlan })}
        options={studentLoanPlans}
        selectedId={input.studentLoanPlan}
        title="Student loan repayment"
        visible={isLoanSheetOpen}
      />
    </InstitutionCard>
  );
}
