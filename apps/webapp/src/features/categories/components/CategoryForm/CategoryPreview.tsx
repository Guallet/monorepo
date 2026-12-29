import { FormPreviewCard } from '@/components/Forms/FormPreviewCard';
import { CategoryIcon } from '@guallet/luna/icons';
import { Box, CardProps, Group, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

interface CategoryPreviewProps extends CardProps {
  name: string;
  icon: string;
  colour: string;
  /** Name of the parent, for a subcategory. */
  parentName?: string;
}

/** How the category being edited will look in lists. */
export function CategoryPreview({
  name,
  icon,
  colour,
  parentName,
  ...props
}: Readonly<CategoryPreviewProps>) {
  const { t } = useTranslation();

  return (
    <FormPreviewCard {...props}>
      <Group gap="sm" wrap="nowrap">
        <Box
          w={40}
          h={40}
          bg={colour || 'gray.5'}
          style={{
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {icon && <CategoryIcon name={icon} color="#ffffff" size={20} />}
        </Box>
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text size="sm" fw={600} truncate>
            {name || t('screens.categories.preview.noName', 'Category name')}
          </Text>
          {parentName && (
            <Text size="xs" c="dimmed" truncate>
              {t('screens.categories.preview.parent', {
                defaultValue: 'In {{name}}',
                name: parentName,
              })}
            </Text>
          )}
        </Stack>
      </Group>
    </FormPreviewCard>
  );
}
