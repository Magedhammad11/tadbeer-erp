import { http } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { db } from '../db';
import { api, route, ApiError, createToken, serializeUser, permissionsOf, requireFields, logActivity, validationError } from '../utils';

export const authHandlers = [
  // POST /auth/login  { email, password } -> { data: { token, user, permissions } }
  http.post(
    api(ENDPOINTS.auth.login),
    route(
      null,
      ({ body }) => {
        requireFields(body, ['email', 'password']);
        const user = db.all('users').find((u) => u.email.toLowerCase() === String(body.email).trim().toLowerCase());
        if (!user || user.password !== body.password) {
          throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
        }
        if (!user.active) throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
        db.update('users', user.id, { lastLoginAt: new Date().toISOString() });
        logActivity(user, 'login', 'user', user.id, user.name);
        return { data: { token: createToken(user), user: serializeUser(user), permissions: permissionsOf(user) } };
      },
      { auth: false },
    ),
  ),

  // GET /auth/me -> { data: { user, permissions } }
  http.get(
    api(ENDPOINTS.auth.me),
    route(null, ({ user }) => ({ data: { user: serializeUser(user), permissions: permissionsOf(user) } })),
  ),

  http.post(api(ENDPOINTS.auth.logout), route(null, () => ({ ok: true }))),

  // POST /auth/change-password { currentPassword, newPassword }
  http.post(
    api(ENDPOINTS.auth.changePassword),
    route(null, ({ body, user }) => {
      requireFields(body, ['currentPassword', 'newPassword']);
      if (body.currentPassword !== user.password) throw validationError({ currentPassword: 'incorrect' });
      if (String(body.newPassword).length < 6) throw validationError({ newPassword: 'min' });
      db.update('users', user.id, { password: body.newPassword });
      return { ok: true };
    }),
  ),
];
