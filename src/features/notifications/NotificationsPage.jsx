import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CheckCheck, Bell } from 'lucide-react';
import { Button, Card, EmptyState, PageHeader, Pagination, Segmented, Select, Skeleton } from '@/components/ui';
import { useListParams } from '@/hooks/useListParams';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useNotifications, useMarkRead, useMarkAllRead, useUnreadCount } from './hooks';
import { NotificationItem } from './NotificationItem';

const TYPES = ['low_stock', 'invoice_overdue', 'purchase_received', 'system'];

export default function NotificationsPage() {
  const { t } = useTranslation('notifications');
  useDocumentTitle(t('title'));
  const navigate = useNavigate();
  const { params, setParams } = useListParams({ pageSize: 15 });
  const { data, isLoading } = useNotifications(params);
  const { data: unread = 0 } = useUnreadCount();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const rows = data?.data ?? [];

  return (
    <div>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <Button variant="secondary" icon={CheckCheck} onClick={() => markAll.mutate()} disabled={unread === 0} loading={markAll.isPending}>
            {t('markAllRead')}
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <Segmented
            value={params.unread === 'true' ? 'unread' : 'all'}
            onChange={(v) => setParams({ unread: v === 'unread' ? 'true' : '' })}
            options={[
              { value: 'all', label: t('all') },
              { value: 'unread', label: t('unread'), count: unread },
            ]}
          />
          <Select
            className="w-48"
            value={params.type ?? ''}
            onChange={(e) => setParams({ type: e.target.value })}
            placeholder={t('common:labels.all')}
            options={TYPES.map((type) => ({ value: type, label: t(`types.${type}`) }))}
          />
        </div>
        <div className="divide-y divide-line">
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex gap-3 p-4">
                <Skeleton className="h-9 w-9 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </div>
            ))}
          {!isLoading && rows.length === 0 && <EmptyState icon={Bell} title={params.unread === 'true' ? t('emptyUnread') : t('empty')} />}
          {rows.map((n) => (
            <NotificationItem
              key={n.id}
              notification={n}
              onClick={() => {
                if (!n.read) markRead.mutate(n.id);
                if (n.link) navigate(n.link);
              }}
            />
          ))}
        </div>
        {data?.meta && data.meta.total > 0 && <Pagination meta={data.meta} onPageChange={(page) => setParams({ page })} />}
      </Card>
    </div>
  );
}
