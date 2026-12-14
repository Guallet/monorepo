import { Avatar, AvatarProps } from '@mantine/core';
import { CategoryIcon } from './CategoryIcon';

interface CategoryAvatarProps extends Omit<AvatarProps, 'color'> {
  categoryId: string | null;
  color?: string | null;
}

export function CategoryAvatar({
  categoryId,
  color,
  ...props
}: Readonly<CategoryAvatarProps>) {
  return (
    <Avatar radius="sm" {...props} color={color ?? undefined} variant="outline">
      <CategoryIcon categoryId={categoryId} />
    </Avatar>
  );
}
