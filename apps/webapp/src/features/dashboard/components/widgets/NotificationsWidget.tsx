import { useTranslation } from 'react-i18next';
import { useUnreadNotifications } from '@guallet/api-react';
import { Center, Loader, Stack, Text } from '@mantine/core';
import { IconBell } from '@tabler/icons-react';
import { useRouter } from '@tanstack/react-router';
import { WidgetCard } from './WidgetCard';
import { WidgetEmpty } from './WidgetEmpty';
import { NotificationWidgetRow } from './NotificationWidgetRow';

const MAX_ITEMS = 3;

export function NotificationsWidget() {
  const { t } = useTranslation();
  const { notifications, unreadCount, isLoading } = useUnreadNotifications();
  const router = useRouter();

  return (
    <WidgetCard
      title={t(
        'screens.dashboard.widgets.notifications.title',
        'Notifications',
      )}
      viewAll={{
        label: t('screens.dashboard.widgets.viewAll', 'View all'),
        onClick: () => router.navigate({ to: '/notifications' }),
      }}
    >
      {isLoading ? (
        <Center h={160}>
          <Loader size="md" />
        </Center>
      ) : notifications.length > 0 ? (
        <Stack gap="md">
          {unreadCount > 0 && (
            <Text size="sm" c="dimmed">
              {t(
                'screens.dashboard.widgets.notifications.unread',
                '{{count}} unread',
                {
                  count: unreadCount,
                },
              )}
            </Text>
          )}
          <Stack gap="sm">
            {notifications.slice(0, MAX_ITEMS).map((notification) => (
              <NotificationWidgetRow
                key={notification.id}
                notification={notification}
              />
            ))}
          </Stack>
        </Stack>
      ) : (
        <WidgetEmpty
          icon={<IconBell size={40} stroke={1.5} />}
          message={t(
            'screens.dashboard.widgets.notifications.empty',
            'You are all caught up.',
          )}
        />
      )}
    </WidgetCard>
  );
}
