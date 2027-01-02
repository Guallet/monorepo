import {
  InstitutionCard,
  InstitutionText,
  institutionStyles,
} from '@/features/institutions/components/InstitutionUi';
import type { IncomeFrequency, SalaryResult } from '@guallet/calculators';
import { useTheme, useThemeMode } from '@guallet/luna-mobile';
import { Text, View } from 'react-native';
import { OptionGroup } from './OptionGroup';
import {
  formatPounds,
  getSalaryBreakdown,
  type BreakdownRow,
} from './salaryBreakdown';
import { frequencyOptions } from './salaryInput';

interface SalaryResultsProps {
  result: SalaryResult;
  /** What the amounts of the breakdown are for. */
  period: IncomeFrequency;
  onPeriodChange: (period: IncomeFrequency) => void;
}

/** Of the text of an amount, readable in both appearances. */
function useAmountColor(isNegative: boolean): string {
  const { colors } = useTheme();
  const isDarkMode = useThemeMode() === 'dark';
  if (isNegative) return colors.status.error;
  return isDarkMode ? colors.support.primary : colors.support.dark;
}

export function SalaryResults({
  result,
  period,
  onPeriodChange,
}: Readonly<SalaryResultsProps>) {
  const { colors, spacing, typography } = useTheme();
  const pay = formatPounds(result.takeHomeMonthly);
  const payColor = useAmountColor(result.takeHomeMonthly < 0);
  const otherPays = `${formatPounds(result.takeHomeAnnual)} a year · ${formatPounds(result.takeHomeWeekly)} a week`;

  return (
    <>
      <InstitutionCard>
        <View
          accessible
          accessibilityLabel={`Take-home pay: ${pay} a month, ${otherPays}`}
          style={{ gap: spacing.xs }}
        >
          <InstitutionText secondary>Take-home pay a month</InstitutionText>
          <Text
            style={{
              color: payColor,
              fontSize: typography.sizes.xxl,
              fontVariant: ['tabular-nums'],
              fontWeight: '700',
            }}
          >
            {pay}
          </Text>
          <InstitutionText secondary>{otherPays}</InstitutionText>
        </View>
      </InstitutionCard>

      {result.pensionTaxRelief > 0 && (
        <InstitutionText secondary>
          {`Relief at source: each year you pay ${formatPounds(result.pensionDeduction)} and HMRC adds ${formatPounds(result.pensionTaxRelief)} of basic-rate tax relief to your pension pot.`}
        </InstitutionText>
      )}

      <InstitutionCard>
        <InstitutionText heading>Pay breakdown</InstitutionText>
        <OptionGroup
          label="Show the breakdown"
          onChange={onPeriodChange}
          options={frequencyOptions}
          value={period}
        />
        {getSalaryBreakdown(result, period).map((row) => (
          <BreakdownRowView key={row.id} row={row} />
        ))}
      </InstitutionCard>
    </>
  );
}

function BreakdownRowView({ row }: Readonly<{ row: BreakdownRow }>) {
  const { colors, spacing, typography } = useTheme();
  let labelColor = colors.text.primary;
  const amountColor = useAmountColor(row.isNegative);
  let fontSize = typography.sizes.md;
  let fontWeight: '400' | '700' = '400';
  let marginLeft = 0;
  if (row.kind === 'total') {
    fontWeight = '700';
  }
  if (row.kind === 'band') {
    labelColor = colors.text.secondary;
    fontSize = typography.sizes.sm;
    marginLeft = spacing.md;
  }
  return (
    <View
      accessible
      accessibilityLabel={`${row.label}: ${row.amount}`}
      style={[institutionStyles.row, { gap: spacing.sm, marginLeft }]}
    >
      <View style={institutionStyles.copy}>
        <Text style={{ color: labelColor, fontSize, fontWeight }}>
          {row.label}
        </Text>
      </View>
      <Text
        style={{
          color: amountColor,
          fontSize,
          fontVariant: ['tabular-nums'],
          fontWeight,
        }}
      >
        {row.amount}
      </Text>
    </View>
  );
}
