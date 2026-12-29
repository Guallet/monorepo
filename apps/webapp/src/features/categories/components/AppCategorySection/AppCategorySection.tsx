import { AppSection } from '@/components/Cards/AppSection';
import { CategoryDto } from '@guallet/api-client';
import { AppCategory } from '@guallet/api-react';
import { Group, ActionIcon, Stack, Divider, Button } from '@mantine/core';
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppCategoryRow } from '../AppCategoryRow/AppCategoryRow';
import { CategoryRow } from '../CategoryRow/CategoryRow';

interface AppCategorySectionProps {
  category: AppCategory;
  onCategorySelected?: (category: AppCategory | CategoryDto) => void;
  onAddSubcategoryClick?: (parentCategory: AppCategory) => void;
}

export function AppCategorySection({
  category,
  onCategorySelected,
  onAddSubcategoryClick,
}: Readonly<AppCategorySectionProps>) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <AppSection>
      <Group wrap="nowrap">
        {isExpanded ? (
          <ActionIcon
            variant="transparent"
            aria-label={t(
              'feature.categories.section.collapse',
              'Hide subcategories',
            )}
            onClick={() => {
              setIsExpanded(false);
            }}
          >
            <IconChevronDown />
          </ActionIcon>
        ) : (
          <ActionIcon
            variant="transparent"
            aria-label={t(
              'feature.categories.section.expand',
              'Show subcategories',
            )}
            onClick={() => {
              setIsExpanded(true);
            }}
          >
            <IconChevronRight />
          </ActionIcon>
        )}

        <AppCategoryRow
          category={category}
          onClick={(category) => {
            if (onCategorySelected) {
              onCategorySelected(category);
            }
          }}
        />
      </Group>
      {isExpanded && (
        <Stack>
          {category.subCategories.length > 0 && (
            <Divider
              label={t(
                'screens.categories.details.subcategories',
                'Subcategories',
              )}
              labelPosition="center"
            />
          )}
          {category.subCategories.map((subCategory) => (
            <CategoryRow
              key={subCategory.id}
              category={subCategory}
              onClick={(category) => {
                if (onCategorySelected) {
                  onCategorySelected(category);
                }
              }}
            />
          ))}
          <Button
            variant="outline"
            onClick={() => {
              if (onAddSubcategoryClick) {
                onAddSubcategoryClick(category);
              }
            }}
          >
            {t('screens.categories.details.addSubcategory', 'Add subcategory')}
          </Button>
        </Stack>
      )}
    </AppSection>
  );
}
