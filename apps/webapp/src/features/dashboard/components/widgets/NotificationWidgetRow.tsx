import { NotificationDto, NotificationType } from '@guallet/api-client';
import { Group, GroupProps, Stack, Text, ThemeIcon } from '@mantine/core';
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconInfoCircle,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import 'dayjs/locale/es';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useLocale } from '@/i18n/useLocale';

dayjs.extend(relativeTime);

const ICONS: Record<NotificationType, typeof IconInfoCircle> = {
  [NotificationType.INFO]: IconInfoCircle,
  [NotificationType.WARNING]: IconAlertTriangle,
  [NotificationType.IMPORTANT]: IconAlertCircle,
  [NotificationType.ACTION_REQUIRED]: IconAlertCircle,
};

const COLORS: Record<NotificationType, string> = {
  [NotificationType.INFO]: 'primary',
  [NotificationType.WARNING]: 'orange',
  [NotificationType.IMPORTANT]: 'error',
  [NotificationType.ACTION_REQUIRED]: 'error',
};

interface NotificationWidgetRowProps extends GroupProps {
  notification: NotificationDto;
}

/** One notification in the dashboard notifications widget. */
export function NotificationWidgetRow({
  notification,
  ...props
}: Readonly<NotificationWidgetRowProps>) {
  const Icon = ICONS[notification.type] ?? IconInfoCircle;
  // Re-renders when the app language changes; Day.js falls back to English
  // for languages it has not loaded.
  const { language } = useLocale();

  return (
    <Group gap="sm" align="flex-start" wrap="nowrap" {...props}>
      <ThemeIcon
        variant="light"
        color={COLORS[notification.type] ?? 'primary'}
        radius="xl"
        size={32}
      >
        <Icon size={16} />
      </ThemeIcon>
      <Stack gap={2} miw={0}>
        <Text size="sm" fw={notification.isRead ? 400 : 600} lineClamp={2}>
          {notification.message}
        </Text>
        <Text size="xs" c="dimmed">
          {dayjs(notification.createdAt).locale(language).fromNow()}
        </Text>
      </Stack>
    </Group>
  );
}
