import { ColourSwatchPicker } from '@/components/ColourSwatchPicker/ColourSwatchPicker';
import { FormCard } from '@/components/Forms/FormCard';
import { FormSection } from '@/components/Forms/FormSection';
import { IconPicker } from '@/components/IconPicker/IconPicker';
import { Group, TextInput } from '@mantine/core';
import { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';

// A type alias, not an interface: the Zod resolver needs an index signature.
export type CategoryFormValues = {
  name: string;
  icon: string;
  colour: string;
};

interface CategoryFormFieldsProps {
  form: UseFormReturnType<CategoryFormValues>;
}

/** Fields shared by the new and edit category screens. */
export function CategoryFormFields({
  form,
}: Readonly<CategoryFormFieldsProps>) {
  const { t } = useTranslation();

  return (
    <FormCard>
      <FormSection>
        <TextInput
          required
          label={t('screens.categories.add.fields.name.label', 'Name')}
          placeholder={t(
            'screens.categories.add.fields.name.placeholder',
            'For example, eating out',
          )}
          {...form.getInputProps('name')}
        />
      </FormSection>
      <FormSection
        title={t(
          'screens.categories.form.sections.appearance.title',
          'Appearance',
        )}
        description={t(
          'screens.categories.form.sections.appearance.description',
          'How the category looks next to transactions.',
        )}
      >
        <Group align="flex-start" gap="xl" wrap="wrap">
          <IconPicker
            name="icon"
            required
            label={t('screens.categories.add.fields.icon.label', 'Icon')}
            value={form.values.icon}
            error={form.errors.icon}
            onValueChanged={(iconName) =>
              form.setFieldValue('icon', iconName ?? '')
            }
            style={{ flex: '0 1 220px' }}
          />
          <ColourSwatchPicker
            required
            label={t('screens.categories.add.fields.colour.label', 'Colour')}
            value={form.values.colour}
            error={form.errors.colour}
            onChange={(colour) => form.setFieldValue('colour', colour)}
          />
        </Group>
      </FormSection>
    </FormCard>
  );
}
