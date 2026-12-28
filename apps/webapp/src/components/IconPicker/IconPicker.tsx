import { ResponsiveModal } from '@guallet/ui-react';
import {
  Group,
  Input,
  InputWrapperProps,
  Text,
  ThemeIcon,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPickerModal } from './IconPickerModal';
import { IconSelect } from '@tabler/icons-react';
import { CategoryIcon } from '@guallet/luna/icons';
import { useTranslation } from 'react-i18next';
import { getIconLabel } from './iconLabels';

interface IconPickerProps extends InputWrapperProps {
  value: string | null;
  onValueChanged: (value: string | null) => void;
  name?: string;
}

export function IconPicker({
  value,
  onValueChanged,
  name,
  ...props
}: Readonly<IconPickerProps>) {
  const { t } = useTranslation();
  const [opened, { open, close }] = useDisclosure(false);

  return (
    <>
      <ResponsiveModal
        opened={opened}
        onClose={close}
        title={t('components.iconPicker.title', 'Select icon')}
        size="lg"
      >
        <IconPickerModal
          onIconSelected={(icon) => {
            onValueChanged?.(icon ?? null);
            close();
          }}
          onCancel={() => close()}
        />
      </ResponsiveModal>
      <Input.Wrapper {...props}>
        <Input
          name={name}
          component="button"
          type="button"
          pointer
          onClick={open}
          rightSection={
            <ThemeIcon variant="white">
              <IconSelect />
            </ThemeIcon>
          }
        >
          {value && value?.length > 0 ? (
            <Group>
              <ThemeIcon variant="white">
                <CategoryIcon name={value} />
              </ThemeIcon>
              <Text>{getIconLabel(t, value)}</Text>
            </Group>
          ) : (
            <Input.Placeholder>
              {t('components.iconPicker.title', 'Select icon')}
            </Input.Placeholder>
          )}
        </Input>
      </Input.Wrapper>
    </>
  );
}
