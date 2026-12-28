import { DeleteButton } from '@/components/Buttons/DeleteButton';
import { AppSection } from '@/components/Cards/AppSection';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { useGroupedCategory, useCategoryMutations } from '@guallet/api-react';
import { CategoryIcon } from '@guallet/luna/icons';
import { Stack, Button, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { CategoryRow } from '../components/CategoryRow/CategoryRow';
import { categoryErrorMessage } from '../categoryErrors';

interface AppCategoryRowProps {
  categoryId: string;
}

export function CategoriesScreen({
  categoryId,
}: Readonly<AppCategoryRowProps>) {
  const { t } = useTranslation();
  const navigation = useNavigate();
  const { category, isLoading } = useGroupedCategory(categoryId);
  const { deleteCategoryMutation } = useCategoryMutations();

  const isParent =
    category?.parentId === null || category?.parentId === undefined;
  // The API refuses to delete a category that still has subcategories.
  const hasSubcategories = (category?.subCategories.length ?? 0) > 0;

  const onDeleteCategory = () => {
    if (category) {
      deleteCategoryMutation.mutate(
        {
          id: category.id,
        },
        {
          onSuccess: () => {
            notifications.show({
              title: t(
                'feature.categories.delete.success.title',
                'Category deleted',
              ),
              message: t(
                'feature.categories.delete.success.message',
                '{{name}} has been deleted.',
                { name: category.name },
              ),
              color: 'green',
            });
            if (isParent) {
              navigation({ to: '/categories' });
            } else {
              navigation({
                to: '/categories/$id',
                params: { id: category.parentId! },
              });
            }
          },
          onError: (error) => {
            notifications.show({
              title: t(
                'feature.categories.delete.error.title',
                'Could not delete category',
              ),
              message: categoryErrorMessage(t, error, 'delete'),
              color: 'red',
            });
          },
        },
      );
    }
  };

  return (
    <BaseScreen
      isLoading={isLoading}
      title={
        category?.name ?? t('screens.categories.details.title', 'Category')
      }
    >
      <Stack>
        <AppSection>
          <Stack align="center">
            <CategoryIcon
              name={category?.icon}
              color={category?.colour ?? 'black'}
            />
            <Text>{category?.name}</Text>
          </Stack>
        </AppSection>

        {isParent && (
          <Stack>
            <AppSection
              title={t(
                'screens.categories.details.subcategories',
                'Subcategories',
              )}
            >
              {category?.subCategories.map((subCategory) => (
                <CategoryRow
                  key={subCategory.id}
                  category={subCategory}
                  onClick={() => {
                    navigation({
                      to: '/categories/$id',
                      params: { id: subCategory.id },
                    });
                  }}
                />
              ))}

              <Button
                variant="outline"
                onClick={() =>
                  navigation({
                    to: '/categories/new',
                    search: { parent: categoryId },
                  })
                }
              >
                {t(
                  'screens.categories.details.addSubcategory',
                  'Add subcategory',
                )}
              </Button>
            </AppSection>
          </Stack>
        )}

        <AppSection>
          <Stack>
            <Button
              onClick={() =>
                navigation({
                  to: '/categories/$id/edit',
                  params: { id: categoryId },
                })
              }
            >
              {t('screens.categories.details.editButton', 'Edit category')}
            </Button>
            {hasSubcategories ? (
              <Text size="sm" c="dimmed">
                {t(
                  'feature.categories.delete.hasSubcategories',
                  'Move or delete the subcategories in this category before deleting it.',
                )}
              </Text>
            ) : (
              <DeleteButton
                modalTitle={t(
                  'feature.categories.delete.confirm.title',
                  'Delete category',
                )}
                modalMessage={t(
                  'feature.categories.delete.confirm.message',
                  'Are you sure you want to delete this category? Its transactions are kept and become uncategorised.',
                )}
                onDelete={() => {
                  onDeleteCategory();
                }}
              >
                {t('feature.categories.delete.button', 'Delete category')}
              </DeleteButton>
            )}
          </Stack>
        </AppSection>
      </Stack>
    </BaseScreen>
  );
}
