import { AppSection } from '@/components/Cards/AppSection';
import { useCategory, useCategoryMutations } from '@guallet/api-react';
import { categoryErrorMessage } from '@/features/categories/categoryErrors';
import { Stack, TextInput, ColorInput, Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { createFileRoute, notFound, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseScreen } from '@/components/Screens/BaseScreen';

export const Route = createFileRoute('/_app/categories/$id_/edit')({
  component: EditCategoryPage,
});

function EditCategoryPage() {
  const { t } = useTranslation();
  const navigation = useNavigate();
  const { id } = Route.useParams();

  const { category, isLoading } = useCategory(id);
  // The mutation refreshes the cached category list after a save.
  const { updateCategoryMutation } = useCategoryMutations();
  const isBusy = updateCategoryMutation.isPending;

  const [name, setName] = useState<string>('');
  const [icon, setIcon] = useState<string>('');
  const [color, setColor] = useState<string>('');

  useEffect(() => {
    if (category) {
      setName(category.name);
      setIcon(category.icon);
      setColor(category.colour);
    }
  }, [category]);

  if (isLoading === false && category === null) {
    // Parent category not found
    notFound();
  }

  const handleSave = async () => {
    try {
      const updatedCategory = await updateCategoryMutation.mutateAsync({
        id,
        request: { name, icon, colour: color },
      });

      notifications.show({
        title: t('feature.categories.save.success.title', 'Category updated'),
        message: t(
          'feature.categories.save.success.message',
          '{{name}} has been updated.',
          { name: updatedCategory.name },
        ),
        color: 'green',
      });

      navigation({ to: '/categories/$id', params: { id: id } });
    } catch (error) {
      notifications.show({
        title: t(
          'feature.categories.save.error.title',
          'Could not save category',
        ),
        message: categoryErrorMessage(t, error, 'save'),
        color: 'red',
      });
    }
  };

  return (
    <BaseScreen
      isLoading={isLoading}
      title={t('screens.categories.edit.title', 'Edit category')}
    >
      <Stack>
        <AppSection title="Category details">
          <TextInput
            label="Name"
            placeholder="Enter category name"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          <TextInput
            label="Icon"
            placeholder="Enter icon name"
            value={icon}
            onChange={(event) => setIcon(event.currentTarget.value)}
          />
          <ColorInput
            closeOnColorSwatchClick
            label="Colour"
            placeholder="Select the category colour"
            value={color}
            onChange={(value) => setColor(value)}
            format="hex"
            swatches={[
              '#25262b',
              '#868e96',
              '#fa5252',
              '#e64980',
              '#be4bdb',
              '#7950f2',
              '#4c6ef5',
              '#228be6',
              '#15aabf',
              '#12b886',
              '#40c057',
              '#82c91e',
              '#fab005',
              '#fd7e14',
              '#fd7e14',
              '#fd7e14',
            ]}
          />
        </AppSection>
        <Button
          onClick={() => {
            handleSave();
          }}
          loading={isBusy}
        >
          Save
        </Button>
      </Stack>
    </BaseScreen>
  );
}
