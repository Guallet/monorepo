import { useUserScopedMutation } from '../userScopedMutation';
import { useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import {
  NOTIFICATIONS_QUERY_KEY,
  UNREAD_NOTIFICATIONS_QUERY_KEY,
} from './useNotifications';

export function useNotificationMutations() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const markAsReadMutation = useUserScopedMutation({
    mutationFn: async ({ id, isRead }: { id: string; isRead: boolean }) => {
      return await gualletClient.notifications.update({
        id,
        dto: { isRead },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_QUERY_KEY],
      });
      await queryClient.invalidateQueries({
        queryKey: [UNREAD_NOTIFICATIONS_QUERY_KEY],
      });
    },
  });

  const markAllAsReadMutation = useUserScopedMutation({
    mutationFn: async () => {
      return await gualletClient.notifications.markAllAsRead();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_QUERY_KEY],
      });
      await queryClient.invalidateQueries({
        queryKey: [UNREAD_NOTIFICATIONS_QUERY_KEY],
      });
    },
  });

  const deleteMutation = useUserScopedMutation({
    mutationFn: async (id: string) => {
      return await gualletClient.notifications.delete(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_QUERY_KEY],
      });
      await queryClient.invalidateQueries({
        queryKey: [UNREAD_NOTIFICATIONS_QUERY_KEY],
      });
    },
  });

  return {
    markAsReadAsync: (id: string, isRead: boolean) =>
      markAsReadMutation.mutateAsync({ id, isRead }),
    markAllAsReadAsync: () => markAllAsReadMutation.mutateAsync(),
    deleteNotificationAsync: (id: string) => deleteMutation.mutateAsync(id),
    markAsRead: (id: string) => markAsReadMutation.mutate({ id, isRead: true }),
    markAsUnread: (id: string) =>
      markAsReadMutation.mutate({ id, isRead: false }),
    markAllAsRead: () => markAllAsReadMutation.mutate(),
    deleteNotification: (id: string) => deleteMutation.mutate(id),
    isUpdating: markAsReadMutation.isPending || markAllAsReadMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
