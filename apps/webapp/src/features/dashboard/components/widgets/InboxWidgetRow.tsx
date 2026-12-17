import { InboxTransaction, useAccount } from '@guallet/api-react';
import { Group, GroupProps, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';

interface InboxWidgetRowProps extends GroupProps {
  transaction: InboxTransaction;
}

/** One uncategorised transaction in the dashboard inbox widget. */
export function InboxWidgetRow({
  transaction,
  ...props
}: Readonly<InboxWidgetRowProps>) {
  const { t } = useTranslation();
  const { account } = useAccount(transaction.accountId);

  return (
    <Group justify="space-between" wrap="nowrap" gap="sm" {...props}>
      <Stack gap={0} miw={0}>
        <Text size="sm" fw={600} truncate>
          {transaction.description}
        </Text>
        <Text size="xs" c="dimmed" truncate>
          {account?.name ??
            t('screens.dashboard.widgets.inbox.unknownAccount', 'Account')}
        </Text>
      </Stack>
      <AmountLabel
        amount={transaction.amount}
        currencyCode={transaction.currency}
        colored
        size="sm"
        fw={600}
      />
    </Group>
  );
}
