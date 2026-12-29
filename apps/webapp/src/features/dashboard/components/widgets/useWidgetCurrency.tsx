import { NativeSelect } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { sortCurrencies } from '@/utils/sumMoney';

/**
 * The currency a widget shows, as amounts in different currencies can't be
 * added together. Starts with the default currency when it is used, and offers
 * a picker for the widget header when there is more than one.
 */
export function useWidgetCurrency(usedCurrencies: readonly string[]) {
  const { t } = useTranslation();
  const defaultCurrency = useDefaultCurrency();
  const [selected, setSelected] = useState<string | null>(null);

  const currencies = sortCurrencies(usedCurrencies, defaultCurrency);
  const currency =
    selected && currencies.includes(selected)
      ? selected
      : (currencies[0] ?? defaultCurrency);

  const picker =
    currencies.length > 1 ? (
      <NativeSelect
        size="xs"
        aria-label={t('screens.dashboard.widgets.currency', 'Currency')}
        data={currencies}
        value={currency}
        onChange={(event) => setSelected(event.currentTarget.value)}
      />
    ) : undefined;

  return { currency, picker };
}
