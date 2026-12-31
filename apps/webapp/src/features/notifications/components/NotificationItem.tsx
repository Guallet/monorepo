import { NotificationDto, NotificationType } from '@guallet/api-client';
import {
  ActionIcon,
  Box,
  Group,
  Stack,
  Tooltip,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

interface NotificationItemProps {
  notification: NotificationDto;
  getIcon: (type: NotificationType) => React.ReactNode;
  onClick: () => void;
  onMarkAsRead: () => void;
}

export function NotificationItem({
  notification,
  getIcon,
  onClick,
  onMarkAsRead,
}: Readonly<NotificationItemProps>) {
  const { t } = useTranslation();
  const markAsReadLabel = t(
    'screens.notifications.screen.actions.markAsRead',
    'Mark as read',
  );

  return (
    <Group
      gap="xs"
      wrap="nowrap"
      style={{
        cursor: notification.action ? 'pointer' : 'default',
        opacity: notification.isRead ? 0.6 : 1,
      }}
      onClick={onClick}
    >
      <Box>{getIcon(notification.type)}</Box>
      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
        {notification.action ? (
          // Its click reaches the row, which opens the notification.
          <UnstyledButton>
            <Text size="xs" lineClamp={2}>
              {notification.message}
            </Text>
          </UnstyledButton>
        ) : (
          <Text size="xs" lineClamp={2}>
            {notification.message}
          </Text>
        )}
        <Text size="xs" c="dimmed">
          {dayjs(notification.createdAt).fromNow()}
        </Text>
      </Stack>
      {!notification.isRead && (
        <Tooltip label={markAsReadLabel}>
          <ActionIcon
            variant="subtle"
            size="sm"
            aria-label={markAsReadLabel}
            onClick={(e) => {
              e.stopPropagation();
              onMarkAsRead();
            }}
          >
            <IconCheck size={14} />
          </ActionIcon>
        </Tooltip>
      )}
    </Group>
  );
}
