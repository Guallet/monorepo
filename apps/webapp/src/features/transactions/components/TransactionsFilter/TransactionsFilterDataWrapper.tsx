import { AccountDto, CategoryDto } from '@guallet/api-client';
import { TransactionsFilter } from './TransactionsFilter';
import { FilterData } from './FilterData';
import { useAccounts, useCategories } from '@guallet/api-react';
import { Badge, Button, Modal } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useDisclosure } from '@mantine/hooks';
import { IconFilter } from '@tabler/icons-react';

interface TransactionsFilterDataWrapperProps {
  selectedAccounts: AccountDto[] | string[] | null;
  selectedCategories: CategoryDto[] | string[] | null;
  dateRange: { startDate: Date; endDate: Date } | null;
  onFiltersUpdate: (filters: FilterData) => void;
}

export function TransactionsFilterDataWrapper({
  selectedAccounts,
  selectedCategories,
  dateRange,
  onFiltersUpdate,
}: Readonly<TransactionsFilterDataWrapperProps>) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [opened, { open, close }] = useDisclosure(false);
  const { accounts } = useAccounts();
  const { categories } = useCategories();

  const mappedSelectedAccounts = (selectedAccounts ?? accounts)
    .map((account) =>
      typeof account === 'string'
        ? accounts.find((a) => a.id === account)
        : account,
    )
    .filter((account): account is AccountDto => account !== undefined);

  const mappedSelectedCategories = (selectedCategories ?? categories)
    .map((category) =>
      typeof category === 'string'
        ? categories.find((c) => c.id === category)
        : category,
    )
    .filter((category): category is CategoryDto => category !== undefined);

  const handleFiltersUpdate = (newFilters: FilterData) => {
    const finalFilters = { ...newFilters };

    // Because all the accounts are selected, just return null or undefined
    if (newFilters.selectedAccounts?.length === accounts.length) {
      finalFilters.selectedAccounts = undefined;
    }
    // Because all the categories are selected, just return null or undefined
    if (newFilters.selectedCategories?.length === categories.length) {
      finalFilters.selectedCategories = undefined;
    }
    onFiltersUpdate(finalFilters);
  };

  const filters = {
    selectedAccounts: mappedSelectedAccounts,
    selectedCategories: mappedSelectedCategories,
    dateRange: dateRange,
  };

  // Count active filters
  const activeFiltersCount = [
    mappedSelectedAccounts.length > 0 &&
      mappedSelectedAccounts.length < accounts.length,
    mappedSelectedCategories.length > 0 &&
      mappedSelectedCategories.length < categories.length,
    dateRange !== null,
  ].filter(Boolean).length;

  // Mobile view: Show filter icon with badge
  if (isMobile) {
    return (
      <>
        <Button
          variant="default"
          fullWidth
          justify="space-between"
          leftSection={<IconFilter size={18} stroke={1.5} />}
          rightSection={
            activeFiltersCount > 0 ? (
              <Badge size="sm" radius="xl" variant="filled">
                {activeFiltersCount}
              </Badge>
            ) : undefined
          }
          onClick={open}
        >
          {t('components.transactionsFilter.open', 'Filters')}
        </Button>
        <Modal
          opened={opened}
          onClose={close}
          title={t(
            'components.transactionsFilter.title',
            'Filter transactions',
          )}
          fullScreen={isMobile}
          centered
          size="lg"
          transitionProps={{ transition: 'slide-up', duration: 200 }}
        >
          <TransactionsFilter
            filters={filters}
            onFiltersUpdate={handleFiltersUpdate}
            onCloseMobileModal={() => {
              close();
            }}
          />
        </Modal>
      </>
    );
  }

  // Desktop view: Show filters inline
  return (
    <TransactionsFilter
      filters={filters}
      onFiltersUpdate={handleFiltersUpdate}
      onCloseMobileModal={() => {
        close();
      }}
    />
  );
}
