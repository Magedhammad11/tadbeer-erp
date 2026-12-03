import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { notificationsService } from '@/api/services';

/** Unread badge in the top bar - polled every 30s so new alerts appear without reloading. */
export function useUnreadCount() {
  return useQuery({
    queryKey: qk.notifications.unreadCount,
    queryFn: notificationsService.unreadCount,
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

export function useNotifications(params) {
  return useQuery({
    queryKey: qk.notifications.list(params),
    queryFn: () => notificationsService.list(params),
    placeholderData: (prev) => prev,
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => notificationsService.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications.all }),
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsService.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications.all }),
  });
}
