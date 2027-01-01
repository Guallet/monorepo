import { SelectionSheet } from '@/components/ui/SelectionSheet';
import {
  InstitutionButton,
  InstitutionCard,
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import {
  calculateSalary,
  type IncomeFrequency,
  type PensionMode,
  type PensionType,
  type SalaryValues,
  type StudentLoanPlan,
} from '@guallet/calculators';
import { TextInput, useTheme } from '@guallet/luna-mobile';
import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { Keyboard, Switch, View } from 'react-native';
import { z } from 'zod';
import { OptionGroup } from './OptionGroup';
import {
  frequencyOptions,
  groupPounds,
  parsePercentage,
  parsePounds,
} from './salaryInput';
import { SalaryResults } from './SalaryResults';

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

const schema = z
  .object({
    grossIncome: z.string(),
    incomeFrequency: z.enum(['annual', 'monthly', 'weekly']),
    isScotland: z.boolean(),
    pensionType: z.enum(['none', 'salaryScrifice', 'reliefAtSource']),
    pensionMode: z.enum(['percentage', 'fixed']),
    pensionValue: z.string(),
    studentLoanPlan: z.enum([
      'none',
      'plan1',
      'plan2',
      'plan4',
      'plan5',
      'postgrad',
    ]),
  })
  .transform((input, context): SalaryValues => {
    const grossIncome = parsePounds(input.grossIncome);
    if (grossIncome === null) {
      context.addIssue({
        code: 'custom',
        path: ['grossIncome'],
        message:
          'Enter an income in whole pounds, up to one billion, such as 35,000.',
      });
    }
    let pensionValue: number | null = 0;
    if (input.pensionType !== 'none') {
      let parse = parsePercentage;
      let message = 'Enter a percentage between 0 and 100.';
      if (input.pensionMode === 'fixed') {
        parse = parsePounds;
        message = 'Enter a yearly amount in whole pounds, such as 3,000.';
      }
      pensionValue = parse(input.pensionValue);
      if (pensionValue === null) {
        context.addIssue({ code: 'custom', path: ['pensionValue'], message });
      }
    }
    if (grossIncome === null || pensionValue === null) return z.NEVER;
    return { ...input, grossIncome, pensionValue };
  });

const defaultValues: z.input<typeof schema> = {
  grossIncome: '35,000',
  incomeFrequency: 'annual',
  isScotland: false,
  pensionType: 'none',
  pensionMode: 'percentage',
  pensionValue: '',
  studentLoanPlan: 'none',
};

/** The results change with the form, so there is nothing to submit. */
export function SalaryForm() {
  const { spacing } = useTheme();
  const [isLoanSheetOpen, setIsLoanSheetOpen] = useState(false);
  const [breakdownPeriod, setBreakdownPeriod] =
    useState<IncomeFrequency>('monthly');
  const form = useForm({ defaultValues, validators: { onChange: schema } });
  const values = useSelector(form.store, (state) => state.values);
  const { data: salary } = schema.safeParse(values);

  return (
    <>
      <InstitutionCard>
        <form.Field name="grossIncome">
          {(field) => (
            <TextInput
              accessibilityHint={field.state.meta.errors[0]?.message}
              accessibilityLabel="Gross income in pounds"
              error={field.state.meta.errors[0]?.message}
              keyboardType="number-pad"
              label="Gross income (£)"
              onBlur={field.handleBlur}
              onChangeText={(text) =>
                field.handleChange(groupPounds(text, field.state.value))
              }
              value={field.state.value}
            />
          )}
        </form.Field>
        <form.Field name="incomeFrequency">
          {(field) => (
            <OptionGroup
              label="Income frequency"
              onChange={field.handleChange}
              options={frequencyOptions}
              value={field.state.value}
            />
          )}
        </form.Field>
        <View style={[institutionStyles.row, { gap: spacing.md }]}>
          <View style={institutionStyles.copy}>
            <InstitutionText>I pay Scottish income tax</InstitutionText>
          </View>
          <form.Field name="isScotland">
            {(field) => (
              <Switch
                accessibilityLabel="I pay Scottish income tax"
                onValueChange={field.handleChange}
                value={field.state.value}
              />
            )}
          </form.Field>
        </View>

        <InstitutionText>Pension contribution</InstitutionText>
        <form.Field name="pensionType">
          {(field) => (
            <OptionGroup
              label="Pension contribution"
              onChange={field.handleChange}
              options={pensionTypes}
              value={field.state.value}
            />
          )}
        </form.Field>
        {values.pensionType !== 'none' && (
          <>
            <form.Field name="pensionMode">
              {(field) => (
                <OptionGroup
                  label="Contribution in"
                  onChange={(mode) => {
                    if (mode === field.state.value) return;
                    field.handleChange(mode);
                    // 5% and £5 have nothing to do with each other.
                    form.resetField('pensionValue');
                  }}
                  options={pensionModes}
                  value={field.state.value}
                />
              )}
            </form.Field>
            <form.Field name="pensionValue">
              {(field) => {
                const error = field.state.meta.errors[0]?.message;
                return (
                  <>
                    {values.pensionMode === 'percentage' && (
                      <TextInput
                        accessibilityHint={error}
                        accessibilityLabel="Contribution as a percentage"
                        error={error}
                        keyboardType="decimal-pad"
                        onBlur={field.handleBlur}
                        onChangeText={field.handleChange}
                        placeholder="For example, 5"
                        value={field.state.value}
                      />
                    )}
                    {values.pensionMode === 'fixed' && (
                      <TextInput
                        accessibilityHint={error}
                        accessibilityLabel="Contribution in pounds per year"
                        error={error}
                        keyboardType="number-pad"
                        onBlur={field.handleBlur}
                        onChangeText={(text) =>
                          field.handleChange(
                            groupPounds(text, field.state.value),
                          )
                        }
                        placeholder="For example, 3,000"
                        value={field.state.value}
                      />
                    )}
                  </>
                );
              }}
            </form.Field>
            {values.pensionType === 'reliefAtSource' && (
              <InstitutionText secondary>
                Enter the full contribution, including the tax relief HMRC adds.
              </InstitutionText>
            )}
          </>
        )}

        <InstitutionText>Student loan repayment</InstitutionText>
        <form.Field name="studentLoanPlan">
          {(field) => {
            const label = studentLoanPlans.find(
              ({ id }) => id === field.state.value,
            )?.label;
            return (
              <>
                <InstitutionButton
                  accessibilityLabel={`Student loan repayment: ${label}`}
                  onClick={() => {
                    Keyboard.dismiss();
                    setIsLoanSheetOpen(true);
                  }}
                  variant="outline"
                >
                  {label}
                </InstitutionButton>
                <SelectionSheet
                  onClose={() => setIsLoanSheetOpen(false)}
                  onSelect={(id) => field.handleChange(id as StudentLoanPlan)}
                  options={studentLoanPlans}
                  selectedId={field.state.value}
                  title="Student loan repayment"
                  visible={isLoanSheetOpen}
                />
              </>
            );
          }}
        </form.Field>
      </InstitutionCard>
      {salary && (
        <SalaryResults
          onPeriodChange={setBreakdownPeriod}
          period={breakdownPeriod}
          result={calculateSalary(salary)}
        />
      )}
      {!salary && (
        <InstitutionText secondary>
          Enter the amounts above to see your take-home pay.
        </InstitutionText>
      )}
    </>
  );
}
