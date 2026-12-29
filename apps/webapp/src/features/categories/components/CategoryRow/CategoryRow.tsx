import { CategoryAvatar } from '@/components/Categories/CategoryAvatar';
import { CategoryDto } from '@guallet/api-client';
import { UnstyledButton, Group, Text } from '@mantine/core';

interface CategoryRowProps {
  category: CategoryDto;
  onClick?: (category: CategoryDto) => void;
}

export function CategoryRow({ category, onClick }: Readonly<CategoryRowProps>) {
  return (
    <UnstyledButton
      miw={0}
      maw="100%"
      onClick={() => {
        if (onClick) {
          onClick(category);
        }
      }}
    >
      <Group wrap="nowrap">
        <CategoryAvatar categoryId={category.id} style={{ flexShrink: 0 }} />
        <Text truncate title={category.name}>
          {category.name}
        </Text>
      </Group>
    </UnstyledButton>
  );
}
