import { AmountLabel } from '@/components/Amount/AmountLabel';
import { AccountAvatar } from './AccountAvatar';
import { getAccountTypeTitleSingular } from '../models/Account';
import { AccountDto } from '@guallet/api-client';
import {
  Checkbox,
  Group,
  Input,
  InputWrapperProps,
  Stack,
  Text,
} from '@mantine/core';

interface AccountCardsPickerProps extends Omit<InputWrapperProps, 'onChange'> {
  accounts: AccountDto[];
  value: string[];
  onChange: (accountIds: string[]) => void;
  /** For a list that holds only accounts that can go together. */
  allowMixedCurrencies?: boolean;
}

/**
 * Account cards to tick. Once one account is ticked, only accounts in the same
 * currency can join it, unless `allowMixedCurrencies` is set.
 */
export function AccountCardsPicker({
  accounts,
  value,
  onChange,
  allowMixedCurrencies = false,
  ...props
}: Readonly<AccountCardsPickerProps>) {
  const selectedCurrency = accounts.find((account) =>
    value.includes(account.id),
  )?.currency;

  return (
    <Input.Wrapper {...props}>
      <Checkbox.Group value={value} onChange={onChange}>
        <Stack gap="xs">
          {accounts.map((account) => (
            <Checkbox.Card
              key={account.id}
              value={account.id}
              radius="md"
              p="sm"
              disabled={
                !allowMixedCurrencies &&
                !!selectedCurrency &&
                account.currency !== selectedCurrency &&
                !value.includes(account.id)
              }
              styles={{
                card: {
                  borderColor: value.includes(account.id)
                    ? 'var(--mantine-color-primary-6)'
                    : undefined,
                  background: value.includes(account.id)
                    ? 'var(--mantine-color-primary-0)'
                    : undefined,
                },
              }}
            >
              <Group wrap="nowrap" gap="sm">
                <Checkbox.Indicator />
                <AccountAvatar accountId={account.id} size={32} radius="xl" />
                <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" fw={600} truncate>
                    {account.name}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {getAccountTypeTitleSingular(account.type)}
                  </Text>
                </Stack>
                <AmountLabel
                  amount={account.balance.amount}
                  currencyCode={account.balance.currency}
                  size="sm"
                />
              </Group>
            </Checkbox.Card>
          ))}
        </Stack>
      </Checkbox.Group>
    </Input.Wrapper>
  );
}
