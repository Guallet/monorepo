import { ColourSwatchPicker } from '@/components/ColourSwatchPicker/ColourSwatchPicker';
import { AmountInput } from '@/components/Forms/AmountInput';
import { FormCard } from '@/components/Forms/FormCard';
import { FormSection } from '@/components/Forms/FormSection';
import { IconPicker } from '@/components/IconPicker/IconPicker';
import { CategoryPicker } from '@/features/categories/components/CategoryPicker/CategoryPicker';
import { useLocale } from '@/i18n/useLocale';
import { getCurrencyName } from '@/utils/currencyName';
import { CategoryDto } from '@guallet/api-client';
import { Currency } from '@guallet/money';
import { Group, Pill, Select, TextInput } from '@mantine/core';
import { UseFormReturnType } from '@mantine/form';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export interface BudgetFormValues {
  name: string;
  amount: number;
  currency: string;
  colour: string;
  icon: string;
  categories: CategoryDto[];
}

interface BudgetFormFieldsProps {
  form: UseFormReturnType<BudgetFormValues>;
  /** Currency codes the budget can use. */
  currencies: string[];
}

/** Fields shared by the new and edit budget screens. */
export function BudgetFormFields({
  form,
  currencies,
}: Readonly<BudgetFormFieldsProps>) {
  const { t } = useTranslation();
  const { locale, language } = useLocale();

  const currencyOptions = useMemo(
    () =>
      [...new Set(currencies)]
        .map((code) => Currency.fromISOCode(code, locale))
        .map((currency) => ({
          value: currency.code,
          label: `${currency.code} · ${getCurrencyName(currency, language)}`,
        })),
    [currencies, locale, language],
  );

  const currency = Currency.fromISOCode(form.values.currency, locale);
  const selectedCount = form.values.categories.length;

  return (
    <FormCard>
      <FormSection>
        <TextInput
          required
          label={t('screens.budgets.create.form.name.label', 'Name')}
          placeholder={t(
            'screens.budgets.create.form.name.placeholder',
            'For example, food and drink',
          )}
          {...form.getInputProps('name')}
        />
        <Group align="flex-end" gap="lg" wrap="wrap">
          <AmountInput
            required
            label={t(
              'screens.budgets.create.form.amount.label',
              'Budget amount',
            )}
            currency={currency}
            min={0}
            style={{ flex: '1 1 220px' }}
            {...form.getInputProps('amount')}
          />
          <Select
            required
            label={t('screens.budgets.create.form.currency.label', 'Currency')}
            data={currencyOptions}
            allowDeselect={false}
            style={{ flex: '0 1 220px' }}
            {...form.getInputProps('currency')}
          />
        </Group>
      </FormSection>
      <FormSection
        title={t(
          'screens.budgets.create.form.sections.categories.title',
          'Categories',
        )}
        description={t(
          'screens.budgets.create.form.sections.categories.description',
          'Spending in these categories counts towards the limit.',
        )}
        meta={
          selectedCount > 0 &&
          t('screens.budgets.create.form.categories.selected', {
            defaultValue: '{{count}} selected',
            count: selectedCount,
          })
        }
      >
        <CategoryPicker
          mode="multiple"
          required
          aria-label={t(
            'screens.budgets.create.form.categories.label',
            'Categories',
          )}
          selectedCategories={form.values.categories}
          onSelectionChanged={(categories: CategoryDto[]) => {
            form.setFieldValue('categories', categories);
          }}
          error={form.errors.categories}
        />
        {selectedCount > 0 && (
          <Pill.Group>
            {form.values.categories.map((category) => (
              <Pill
                key={category.id}
                size="md"
                withRemoveButton
                removeButtonProps={{
                  'aria-label': t(
                    'screens.budgets.create.form.categories.remove',
                    {
                      defaultValue: 'Remove {{name}}',
                      name: category.name,
                    },
                  ),
                }}
                onRemove={() =>
                  form.setFieldValue(
                    'categories',
                    form.values.categories.filter(
                      (item) => item.id !== category.id,
                    ),
                  )
                }
              >
                {category.name}
              </Pill>
            ))}
          </Pill.Group>
        )}
      </FormSection>
      <FormSection>
        <Group align="flex-start" gap="xl" wrap="wrap">
          <IconPicker
            name="icon"
            label={t('screens.budgets.create.form.icon.label', 'Icon')}
            value={form.values.icon}
            onValueChanged={(iconName) =>
              form.setFieldValue('icon', iconName ?? '')
            }
            error={form.errors.icon}
            style={{ flex: '0 1 220px' }}
          />
          <ColourSwatchPicker
            required
            label={t('screens.budgets.create.form.colorPicker.label', 'Colour')}
            value={form.values.colour}
            onChange={(colour) => form.setFieldValue('colour', colour)}
            error={form.errors.colour}
          />
        </Group>
      </FormSection>
    </FormCard>
  );
}
