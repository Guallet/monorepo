import type { InboxTransaction } from '@guallet/api-react';
import { Button, useTheme } from '@guallet/luna-mobile';
import { StyleSheet, Text, View } from 'react-native';
import { formatCurrency } from '../utils';

interface InboxTransactionCardProps {
  transaction: InboxTransaction;
  accountName?: string;
  date: string;
  /** The suggested category, if it still exists. */
  suggestedCategory?: string;
  isBusy: boolean;
  onConfirm: () => void;
  onChooseCategory: () => void;
  onDismiss: () => void;
  onOpen: () => void;
}

/** Where the suggestion comes from. Rules go before the service. */
function getSuggestionSource(transaction: InboxTransaction): string {
  if (transaction.processedCategoryId) return 'Suggested by your rules';
  const confidence = transaction.suggestion?.confidence;
  if (confidence == null) return 'Suggested by your service';
  return `Suggested by your service · ${Math.round(confidence * 100)}%`;
}

export function InboxTransactionCard({
  transaction,
  accountName,
  date,
  suggestedCategory,
  isBusy,
  onConfirm,
  onChooseCategory,
  onDismiss,
  onOpen,
}: Readonly<InboxTransactionCardProps>) {
  const { borderRadius, colors, spacing, typography } = useTheme();
  const { description } = transaction;
  const isExpense = transaction.amount < 0;
  let sign = '+';
  let amountColor = colors.support.primary;
  if (isExpense) {
    sign = '-';
    amountColor = colors.status.error;
  }
  const secondary = {
    color: colors.text.secondary,
    fontSize: typography.sizes.sm,
  };
  // The service can suggest again, but a rule always matches: it can't be
  // dismissed, only changed.
  const canDismiss =
    Boolean(transaction.suggestion) && !transaction.processedCategoryId;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface.background.primary,
          borderColor: colors.surface.border.primary,
          borderRadius: borderRadius.lg,
          gap: spacing.sm,
          padding: spacing.md,
        },
      ]}
    >
      <Text numberOfLines={1} style={secondary}>
        {[accountName, date].filter(Boolean).join(' · ')}
      </Text>
      <View style={[styles.row, { gap: spacing.md }]}>
        <Text
          numberOfLines={2}
          style={{
            color: colors.text.primary,
            flex: 1,
            fontSize: typography.sizes.md,
            fontWeight: '600',
          }}
        >
          {description}
        </Text>
        <Text
          style={[
            styles.amount,
            { color: amountColor, fontSize: typography.sizes.md },
          ]}
        >
          {sign}
          {formatCurrency(transaction.amount, transaction.currency)}
        </Text>
      </View>

      {suggestedCategory && (
        <>
          <Text style={secondary}>{getSuggestionSource(transaction)}</Text>
          <Button
            accessibilityLabel={`Confirm ${suggestedCategory} for ${description}`}
            disabled={isBusy}
            onClick={onConfirm}
          >
            {`Confirm ${suggestedCategory}`}
          </Button>
        </>
      )}
      <Button
        accessibilityLabel={`Choose a category for ${description}`}
        disabled={isBusy}
        onClick={onChooseCategory}
        variant="outline"
      >
        Choose category
      </Button>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Button
          accessibilityLabel={`Edit ${description}`}
          disabled={isBusy}
          onClick={onOpen}
          style={styles.action}
          variant="subtle"
        >
          Edit
        </Button>
        {canDismiss && (
          <Button
            accessibilityLabel={`Dismiss the suggestion for ${description}`}
            disabled={isBusy}
            onClick={onDismiss}
            style={styles.action}
            variant="subtle"
          >
            Dismiss suggestion
          </Button>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  row: { flexDirection: 'row' },
  amount: { fontVariant: ['tabular-nums'], fontWeight: '700' },
  action: { flex: 1 },
});
