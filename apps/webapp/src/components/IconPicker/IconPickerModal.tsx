import { ActionIcon, Button, Group, Stack } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { getIconLabel } from './iconLabels';
import { CategoryIcon, selectableCategoryIconNames } from '@guallet/luna/icons';

interface IconPickerModalProps {
  onIconSelected: (icon: string | undefined) => void;
  onCancel: () => void;
}

export function IconPickerModal({
  onIconSelected,
  onCancel,
}: Readonly<IconPickerModalProps>) {
  const { t } = useTranslation();

  return (
    <Stack>
      <Group wrap="wrap">
        {selectableCategoryIconNames.map((iconName) => (
          <ActionIcon
            key={iconName}
            variant="outline"
            aria-label={getIconLabel(t, iconName)}
            size={50}
            onClick={() => onIconSelected(iconName)}
          >
            <CategoryIcon name={iconName} />
          </ActionIcon>
        ))}
      </Group>
      <Button onClick={onCancel}>{t('common.cancel', 'Cancel')}</Button>
    </Stack>
  );
}
