import { Avatar, Group, Menu, Text, UnstyledButton } from '@mantine/core';
import {
  IconChevronDown,
  IconLogout,
  IconSelector,
  IconSettings,
} from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useUser } from '@guallet/api-react';
import { useTheme } from '@guallet/ui-react';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface UserMenuButtonProps {
  /** `compact` is an avatar pill for the top bar; `sidebar` is a full-width card. */
  variant?: 'compact' | 'sidebar';
}

export function UserMenuButton({
  variant = 'compact',
}: Readonly<UserMenuButtonProps>) {
  const { t } = useTranslation();
  const { colors, spacing, borderRadius } = useTheme();
  const navigate = useNavigate();
  const { user } = useUser();

  const name = user?.name ?? '';
  const email = user?.email ?? '';
  const avatarSrc = user?.profile_src ?? undefined;
  const initials = name ? getInitials(name) : undefined;

  return (
    <Menu
      position={variant === 'sidebar' ? 'top-start' : 'bottom-end'}
      offset={spacing.sm}
      withArrow={false}
      shadow="md"
      openDelay={0}
      closeDelay={100}
      radius="md"
      width={224}
    >
      <Menu.Target>
        {variant === 'sidebar' ? (
          <UnstyledButton
            aria-label={t('layout.userMenu.open', 'Open account menu')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: spacing.sm,
              width: '100%',
              padding: spacing.sm,
              borderRadius: borderRadius.md,
            }}
            className="gu-hover-surface"
          >
            <Avatar src={avatarSrc} radius="xl" size={36} color="primary">
              {initials}
            </Avatar>
            <div style={{ minWidth: 0, flex: 1 }}>
              <Text size="sm" fw={600} truncate>
                {name}
              </Text>
              {email && (
                <Text size="xs" c="dimmed" truncate>
                  {email}
                </Text>
              )}
            </div>
            <IconSelector size={16} color={colors.neutral.midGrey} />
          </UnstyledButton>
        ) : (
          <UnstyledButton
            aria-label={t('layout.userMenu.open', 'Open account menu')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: spacing.xs,
              padding: spacing.xs,
              borderRadius: 999,
            }}
            className="gu-hover-surface"
          >
            <Avatar src={avatarSrc} radius="xl" size={32} color="primary">
              {initials}
            </Avatar>
            <IconChevronDown size={12} color={colors.neutral.midGrey} />
          </UnstyledButton>
        )}
      </Menu.Target>

      <Menu.Dropdown>
        {/* User info header */}
        <Group
          gap={spacing.sm}
          px={spacing.sm}
          pt={spacing.sm}
          pb={spacing.sm}
          wrap="nowrap"
        >
          <Avatar src={avatarSrc} radius="xl" size={38}>
            {initials}
          </Avatar>
          <div style={{ minWidth: 0, flex: 1 }}>
            <Text size="sm" fw={700} truncate>
              {name}
            </Text>
            {email && (
              <Text size="xs" c="dimmed" truncate>
                {email}
              </Text>
            )}
          </div>
        </Group>

        <Menu.Divider />

        <Menu.Item
          leftSection={<IconSettings size={16} />}
          onClick={() => navigate({ to: '/settings' })}
        >
          {t('layout.userMenu.settings', 'Settings')}
        </Menu.Item>

        <Menu.Divider />

        <Menu.Item
          color="red"
          leftSection={<IconLogout size={16} />}
          onClick={() => navigate({ to: '/logout' })}
        >
          {t('layout.userMenu.logout', 'Log out')}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
