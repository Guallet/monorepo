import { AppCategory } from '@guallet/api-react';
import { Group, Badge, Tooltip } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { CategoryRow } from '../CategoryRow/CategoryRow';

interface AppCategoryRowProps {
  category: AppCategory;
  onClick?: (category: AppCategory) => void;
}
export function AppCategoryRow({
  category,
  onClick,
}: Readonly<AppCategoryRowProps>) {
  const { t } = useTranslation();
  return (
    <Group wrap="nowrap" miw={0}>
      <CategoryRow
        category={category}
        onClick={() => {
          if (onClick) {
            onClick(category);
          }
        }}
      />
      <Tooltip
        label={
          category.subCategories.length === 0
            ? t('feature.categories.row.noSubcategories', 'No subcategories')
            : t('feature.categories.row.subcategoryCount', {
                count: category.subCategories.length,
                defaultValue_one: '{{count}} subcategory',
                defaultValue_other: '{{count}} subcategories',
              })
        }
      >
        <Badge circle style={{ flexShrink: 0 }}>
          {category.subCategories.length}
        </Badge>
      </Tooltip>
    </Group>
  );
}
