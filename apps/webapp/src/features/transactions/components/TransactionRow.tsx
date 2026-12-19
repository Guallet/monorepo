import { AccountAvatar } from '@/features/accounts/components/AccountAvatar';
import { CategoryAvatar } from '@/components/Categories/CategoryAvatar';
import { CategoryIcon } from '@/components/Categories/CategoryIcon';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { TransactionDto } from '@guallet/api-client';
import { useAccount, useCategory } from '@guallet/api-react';
import { useTheme } from '@guallet/ui-react';
import { Box, Group, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import classes from './TransactionRow.module.css';

type AvatarType = 'account' | 'category';

// The row never reads `date`, so it takes raw DTOs and the hooks' parsed
// transactions alike.
type TransactionRowItem = Omit<TransactionDto, 'date'>;

interface TransactionRowProps<T extends TransactionRowItem> extends Omit<
  React.ComponentProps<typeof Group>,
  'onClick'
> {
  transaction: T;
  avatarType?: AvatarType;
  showNotes?: boolean;
  onClick?: (transaction: T) => void;
}

/**
 * Clarity transaction row: account avatar with a category badge, the
 * description over a "category · account" meta line, and a signed amount.
 */
export function TransactionRow<T extends TransactionRowItem>({
  transaction,
  avatarType = 'account',
  showNotes = false,
  onClick,
  ...props
}: Readonly<TransactionRowProps<T>>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { account } = useAccount(transaction.accountId);
  const { category } = useCategory(transaction.categoryId ?? null);

  const categoryName =
    category?.name ??
    t('components.transactionRow.uncategorised', 'Uncategorised');
  const meta = [categoryName, account?.name].filter(Boolean).join(' · ');

  return (
    <Group
      justify="space-between"
      align="center"
      wrap="nowrap"
      gap="md"
      px={{ base: 'md', sm: 'lg' }}
      py="sm"
      data-transaction-row
      className={onClick ? classes.clickable : undefined}
      {...(onClick && {
        role: 'button',
        tabIndex: 0,
        onClick: () => onClick(transaction),
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onClick(transaction);
          }
        },
      })}
      {...props}
    >
      {avatarType === 'category' ? (
        <CategoryAvatar
          categoryId={transaction.categoryId}
          size={40}
          radius="xl"
        />
      ) : (
        <Box pos="relative" style={{ flexShrink: 0 }}>
          <AccountAvatar
            accountId={transaction.accountId}
            size={40}
            radius="xl"
          />
          <Box
            aria-hidden
            className={classes.categoryBadge}
            style={{
              background: colors.surface.background.primary,
              borderColor: colors.surface.background.primary,
            }}
          >
            <CategoryIcon categoryId={transaction.categoryId ?? null} />
          </Box>
        </Box>
      )}
      <Stack gap={2} style={{ flexGrow: 1, minWidth: 0 }}>
        <Text size="sm" fw={600} truncate="end">
          {transaction.description}
        </Text>
        <Text size="xs" c="dimmed" truncate="end">
          {meta}
          {showNotes && transaction.notes ? ` · ${transaction.notes}` : ''}
        </Text>
      </Stack>
      <AmountLabel
        amount={transaction.amount}
        currencyCode={transaction.currency}
        colored
        size="sm"
      />
    </Group>
  );
}
