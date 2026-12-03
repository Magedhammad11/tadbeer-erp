import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck } from 'lucide-react';
import { Dropdown, Spinner } from '@/components/ui';
import { useNotifications, useUnreadCount, useMarkRead, useMarkAllRead } from '@/features/notifications/hooks';
import { NotificationItem } from '@/features/notifications/NotificationItem';

export function NotificationsMenu() {
  const { t } = useTranslation('notifications');
  const navigate = useNavigate();
  const { data: unread = 0 } = useUnreadCount();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();

  return (
    <Dropdown
      width="w-[22rem] max-w-[calc(100vw-2rem)]"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-3 hover:text-fg"
          aria-label={t('title')}
        >
          <Bell size={20} />
          {unread > 0 && (
            <span className="absolute -top-0.5 end-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface num">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      )}
    >
      {({ close }) => <MenuBody close={close} navigate={navigate} markRead={markRead} markAll={markAll} unread={unread} />}
    </Dropdown>
  );
}

function MenuBody({ close, navigate, markRead, markAll, unread }) {
  const { t } = useTranslation('notifications');
  const { data, isLoading } = useNotifications({ pageSize: 6 });
  const items = data?.data ?? [];
  return (
    <div>
      <div className="flex items-center justify-between px-2.5 pb-2 pt-1">
        <div>
          <div className="text-sm font-semibold text-fg">{t('title')}</div>
          {unread > 0 && <div className="text-xs text-muted">{t('unreadCount', { count: unread })}</div>}
        </div>
        {unread > 0 && (
          <button type="button" onClick={() => markAll.mutate()} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
            <CheckCheck size={14} />
            {t('markAllRead')}
          </button>
        )}
      </div>
      <div className="max-h-96 overflow-y-auto scrollbar-thin">
        {isLoading && (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        )}
        {!isLoading && items.length === 0 && <p className="py-8 text-center text-sm text-muted">{t('empty')}</p>}
        {items.map((n) => (
          <NotificationItem
            key={n.id}
            compact
            notification={n}
            onClick={() => {
              if (!n.read) markRead.mutate(n.id);
              close();
              if (n.link) navigate(n.link);
            }}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          close();
          navigate('/notifications');
        }}
        className="mt-1 w-full rounded-lg py-2 text-center text-sm font-medium text-brand-600 hover:bg-surface-3"
      >
        {t('viewAll')}
      </button>
    </div>
  );
}
