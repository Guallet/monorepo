import { Burger, Group } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { NotificationIcon } from '@/features/notifications/components/NotificationIcon';
import { AppBrand } from './AppBrand';
import { UserMenuButton } from './UserMenuButton';

interface Props {
  isOpened: boolean;
  onToggle: () => void;
}

/** Compact top bar shown below the `md` breakpoint. */
export default function AppHeader({ isOpened, onToggle }: Readonly<Props>) {
  const { t } = useTranslation();

  return (
    <Group h="100%" px="md" justify="space-between" wrap="nowrap">
      <Group gap="sm" wrap="nowrap">
        <Burger
          opened={isOpened}
          onClick={onToggle}
          size="sm"
          aria-label={t('layout.header.toggleNavigation', 'Toggle navigation')}
        />
        <AppBrand onNavigate={() => isOpened && onToggle()} />
      </Group>

      <Group gap="xs" wrap="nowrap">
        <NotificationIcon />
        <UserMenuButton />
      </Group>
    </Group>
  );
}
