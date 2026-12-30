import type { PropertyDto, PropertyValuationDto } from '@guallet/api-client';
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

interface ValuationFormProps {
  property: PropertyDto;
  /** The valuation to correct; leave out to add one. */
  valuation?: PropertyValuationDto;
  onDone: () => void;
}

/** Adds a valuation, or changes the value of one. A day has one at most. */
export function ValuationForm({
  property,
  valuation,
  onDone,
}: Readonly<ValuationFormProps>) {
  const { t } = useTranslation();
  const { setValuationMutation } = usePropertyMutations();
  const { currency } = property.currentValue;

  const form = useForm<{ date: string | null; value: AmountValue }>({
    initialValues: {
      date: valuation?.date ?? today(),
      value: valuation?.value.amount ?? '',
    },
    validate: {
      date: (date) =>
        date
          ? null
          : t('feature.properties.valuationForm.dateRequired', 'Pick a date'),
      value: (value) => {
        if (value === '') {
          return t(
            'feature.properties.valuationForm.valueRequired',
            'Enter a value',
          );
        }
        return isAmountValid(value, currency)
          ? null
          : t('feature.properties.form.amount.invalid', 'Enter a valid amount');
      },
    },
  });

  const replacesAnother =
    !valuation &&
    property.valuations.some(({ date }) => date === form.values.date);

  const handleSubmit = form.onSubmit(async ({ date, value }) => {
    const money = toMoneyDto(value, currency);
    if (!date || !money) return;
    try {
      await setValuationMutation.mutateAsync({
        id: property.id,
        date,
        value: money,
      });
      notifications.show({
        message: t(
          'feature.properties.valuationForm.saved',
          'Valuation saved.',
        ),
        color: 'green',
      });
      onDone();
    } catch {
      notifications.show({
        message: t(
          'feature.properties.valuationForm.failed',
          "Couldn't save the valuation. Please try again.",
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
          disabled={!!valuation}
          maxDate={today()}
          label={t('feature.properties.valuationForm.date', 'Date')}
          description={
            replacesAnother
              ? t(
                  'feature.properties.valuationForm.replaces',
                  'Replaces the valuation you have on this day.',
                )
              : undefined
          }
          {...form.getInputProps('date')}
        />
        <MoneyInput
          required
          data-autofocus
          currencyCode={currency}
          label={t('feature.properties.valuationForm.value', 'Value')}
          {...form.getInputProps('value')}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>
            {t('common.actions.cancel', 'Cancel')}
          </Button>
          <Button type="submit" loading={setValuationMutation.isPending}>
            {t('common.actions.save', 'Save')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
