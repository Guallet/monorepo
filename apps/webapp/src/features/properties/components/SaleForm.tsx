import type { PropertyDto } from '@guallet/api-client';
import { usePropertyMutations } from '@guallet/api-react';
import { Button, Group, Stack } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { today } from '../models/propertyDays';
import {
  type AmountValue,
  isAmountValid,
  toMoneyDto,
} from '../models/propertyMoney';
import { MoneyInput } from './MoneyInput';

interface SaleFormProps {
  property: PropertyDto;
  onDone: () => void;
}

/** Marks a property as sold. */
export function SaleForm({ property, onDone }: Readonly<SaleFormProps>) {
  const { t } = useTranslation();
  const { updatePropertyMutation } = usePropertyMutations();
  const { currency } = property.currentValue;

  const form = useForm<{ saleDate: string | null; salePrice: AmountValue }>({
    initialValues: { saleDate: today(), salePrice: '' },
    validate: {
      saleDate: (date) =>
        date
          ? null
          : t('feature.properties.saleForm.dateRequired', 'Pick a date'),
      salePrice: (price) => {
        if (price === '') {
          return t(
            'feature.properties.saleForm.priceRequired',
            'Enter the sale price',
          );
        }
        return isAmountValid(price, currency)
          ? null
          : t('feature.properties.form.amount.invalid', 'Enter a valid amount');
      },
    },
  });

  const handleSubmit = form.onSubmit(async ({ saleDate, salePrice }) => {
    try {
      await updatePropertyMutation.mutateAsync({
        id: property.id,
        request: { saleDate, salePrice: toMoneyDto(salePrice, currency) },
      });
      notifications.show({
        message: t(
          'feature.properties.saleForm.saved',
          'Property marked as sold.',
        ),
        color: 'green',
      });
      onDone();
    } catch {
      notifications.show({
        message: t(
          'feature.properties.saleForm.failed',
          "Couldn't save the sale. Please try again.",
        ),
        color: 'red',
      });
    }
  });

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        <DateInput
          required
          minDate={property.purchaseDate ?? undefined}
          maxDate={today()}
          label={t('feature.properties.saleForm.date', 'Sale date')}
          {...form.getInputProps('saleDate')}
        />
        <MoneyInput
          required
          data-autofocus
          currencyCode={currency}
          label={t('feature.properties.saleForm.price', 'Sale price')}
          {...form.getInputProps('salePrice')}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>
            {t('common.actions.cancel', 'Cancel')}
          </Button>
          <Button type="submit" loading={updatePropertyMutation.isPending}>
            {t('feature.properties.saleForm.submit', 'Mark as sold')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
