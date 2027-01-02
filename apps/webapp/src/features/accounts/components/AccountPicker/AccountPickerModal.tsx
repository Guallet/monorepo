import { AccountDto, AccountTypeDto } from '@guallet/api-client';
import { SearchBoxInput } from '@guallet/ui-react';
import {
  ActionIcon,
  Button,
  Checkbox,
  Group,
  ScrollArea,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountCheckbox } from './AccountCheckbox';
import { IconDeselect, IconSelectAll } from '@tabler/icons-react';
import { getAccountTypeTitle } from '../../models/Account';

interface AccountsPickerModalProps {
  accounts: AccountDto[];
  selectedAccounts: AccountDto[];
  onSelectAccounts: (accounts: AccountDto[]) => void;
  onCancel: () => void;
}

export function AccountPickerModal({
  accounts,
  selectedAccounts,
  onSelectAccounts,
  onCancel,
}: Readonly<AccountsPickerModalProps>) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const filteredAccounts = useMemo(() => {
    if (query === '' || query === null || query === undefined) {
      return accounts;
    }
    return accounts.filter((account) => {
      return account.name.toLowerCase().includes(query.toLowerCase());
    });
  }, [query, accounts]);

  const [selectedIds, setSelectedIds] = useState(
    selectedAccounts.map((x) => x.id),
  );

  const groupedAccounts = useMemo(() => {
    const groups: { type: AccountTypeDto; items: AccountDto[] }[] = [];
    filteredAccounts.forEach((account) => {
      const type = account.type;
      const group = groups.find((g) => g.type === type);
      if (group) {
        group.items.push(account);
      } else {
        groups.push({ type, items: [account] });
      }
    });

    return groups;
  }, [filteredAccounts]);

  function deselectAll() {
    setSelectedIds([]);
  }

  function selectAll() {
    setSelectedIds(accounts.map((x) => x.id));
  }

  return (
    <Stack w={'30em'}>
      <Group>
        <SearchBoxInput
          clearLabel={t('common.clearSearch', 'Clear search')}
          style={{ flexGrow: 1 }}
          placeholder={t(
            'components.accountPicker.search.placeholder',
            'Search accounts',
          )}
          query={query}
          onSearchQueryChanged={(newQuery) => {
            setQuery(newQuery);
          }}
        />
        <Tooltip label={t('common.selectAll', 'Select all')}>
          <ActionIcon
            aria-label={t('common.selectAll', 'Select all')}
            onClick={() => {
              selectAll();
            }}
          >
            <IconSelectAll />
          </ActionIcon>
        </Tooltip>

        <Tooltip label={t('common.clearAll', 'Clear all')}>
          <ActionIcon
            aria-label={t('common.clearAll', 'Clear all')}
            onClick={() => {
              deselectAll();
            }}
          >
            <IconDeselect />
          </ActionIcon>
        </Tooltip>
      </Group>
      <ScrollArea.Autosize mah={300}>
        {filteredAccounts.length === 0 && (
          <Text>
            {t('components.accountPicker.empty', 'No accounts found')}
          </Text>
        )}
        <Checkbox.Group value={selectedIds} onChange={setSelectedIds}>
          {groupedAccounts.map(
            (group: { type: AccountTypeDto; items: AccountDto[] }) => (
              <Stack key={group.type}>
                <Text w={500}>{getAccountTypeTitle(group.type)}</Text>
                <Checkbox.Group value={selectedIds} onChange={setSelectedIds}>
                  {group.items.map((item) => (
                    <AccountCheckbox
                      key={item.id}
                      account={item}
                      style={{
                        marginBottom: '5px',
                      }}
                    />
                  ))}
                </Checkbox.Group>
              </Stack>
            ),
          )}
        </Checkbox.Group>
      </ScrollArea.Autosize>
      <Group>
        <Button
          disabled={selectedIds.length === 0}
          onClick={() => {
            onSelectAccounts(
              accounts.filter((x) => selectedIds.includes(x.id)),
            );
          }}
        >
          {t('components.accountPicker.selectButton', 'Select')}
        </Button>
        <Button onClick={() => onCancel()}>
          {t('common.cancel', 'Cancel')}
        </Button>
      </Group>
    </Stack>
  );
}
