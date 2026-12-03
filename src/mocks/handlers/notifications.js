import { http } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P, hasPermission } from '@/config/permissions';
import { db } from '../db';
import { api, route, paginate, notFound, permissionsOf } from '../utils';
import { userName } from '../serializers';

const visibleTo = (user) => {
  const perms = permissionsOf(user);
  return (n) => !n.permission || hasPermission(perms, n.permission);
};
const isRead = (n, user) => n.read === true || (n.readBy ?? []).includes(user.id);
const serialize = (n, user) => ({ ...n, read: isRead(n, user), readBy: undefined });

export const notificationHandlers = [
  // GET /notifications?unread=true&type=&page=&pageSize=
  http.get(
    api(ENDPOINTS.notifications.list),
    route(null, ({ query, user }) => {
      const rows = db
        .all('notifications')
        .filter(visibleTo(user))
        .map((n) => serialize(n, user))
        .filter((n) => (query.unread !== 'true' || !n.read) && (!query.type || n.type === query.type));
      return paginate(rows, query, { defaultSort: 'createdAt', defaultOrder: 'desc' });
    }),
  ),

  // GET /notifications/unread-count -> { data: { count } }
  http.get(
    api(ENDPOINTS.notifications.unreadCount),
    route(null, ({ user }) => ({
      data: { count: db.all('notifications').filter(visibleTo(user)).filter((n) => !isRead(n, user)).length },
    })),
  ),

  http.post(
    api(ENDPOINTS.notifications.markAllRead),
    route(null, ({ user }) => {
      for (const n of db.all('notifications').filter(visibleTo(user))) {
        if (!isRead(n, user)) n.readBy = [...(n.readBy ?? []), user.id];
      }
      db.save();
      return { ok: true };
    }),
  ),

  http.post(
    api(ENDPOINTS.notifications.markRead),
    route(null, ({ params, user }) => {
      const n = db.find('notifications', params.id);
      if (!n) throw notFound('Notification not found');
      if (!isRead(n, user)) {
        n.readBy = [...(n.readBy ?? []), user.id];
        db.save();
      }
      return { data: serialize(n, user) };
    }),
  ),

  // GET /activities?limit=10&entity=
  http.get(
    api(ENDPOINTS.activities.list),
    route(P.DASHBOARD_VIEW, ({ query }) => {
      const rows = db
        .all('activities')
        .filter((a) => !query.entity || a.entity === query.entity)
        .map((a) => ({ ...a, user: userName(a.userId) }));
      return paginate(rows, { pageSize: query.limit || query.pageSize || 10, page: query.page, sort: 'createdAt', order: 'desc' });
    }),
  ),
];
