import { Button } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { AccountDto } from '@guallet/api-client';
import { ResponsiveModal } from '@guallet/ui-react';
import { useAccounts } from '@guallet/api-react';
import { useTranslation } from 'react-i18next';
import { AccountPickerModal } from './AccountPickerModal';

interface AccountsPickerProps {
  selectedAccounts: AccountDto[];
  onSelectedAccountsChange: (accounts: AccountDto[]) => void;
}

export function AccountsPicker({
  selectedAccounts,
  onSelectedAccountsChange,
}: Readonly<AccountsPickerProps>) {
  const { t } = useTranslation();
  const { accounts } = useAccounts();

  const [opened, { open, close }] = useDisclosure(false);

  let buttonCaption: string;
  switch (selectedAccounts.length) {
    case 0:
      buttonCaption = t('components.accountPicker.title', 'Select accounts');
      break;
    case 1:
      buttonCaption = t(
        'components.accountPicker.selectedOne',
        '{{name}} selected',
        { name: selectedAccounts[0].name },
      );
      break;
    case accounts.length:
      buttonCaption = t(
        'components.accountPicker.selectedAll',
        'All accounts selected',
      );
      break;
    default:
      buttonCaption = t('components.accountPicker.selectedCount', {
        count: selectedAccounts.length,
        defaultValue_one: '{{count}} account selected',
        defaultValue_other: '{{count}} accounts selected',
      });
  }

  return (
    <>
      <ResponsiveModal
        opened={opened}
        onClose={close}
        title={t('components.accountPicker.title', 'Select accounts')}
        size="auto"
      >
        <AccountPickerModal
          accounts={accounts}
          selectedAccounts={selectedAccounts}
          onSelectAccounts={(selected) => {
            onSelectedAccountsChange(selected);
            close();
          }}
          onCancel={close}
        />
      </ResponsiveModal>
      <Button variant="outline" onClick={open}>
        {buttonCaption}
      </Button>
    </>
  );
}
