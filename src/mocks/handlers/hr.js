import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P, ALL_PERMISSIONS } from '@/config/permissions';
import { db } from '../db';
import { requireFields, ensureUnique, validationError, serializeUser } from '../utils';
import { crudHandlers } from './crud';

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ''));
const VALID_PERMISSIONS = new Set([ALL_PERMISSIONS, ...Object.values(P)]);

const employeeHandlers = crudHandlers({
  table: 'employees',
  endpoints: ENDPOINTS.employees,
  entity: 'employee',
  permissions: {
    view: [P.EMPLOYEES_VIEW, P.USERS_MANAGE],
    create: P.EMPLOYEES_MANAGE,
    update: P.EMPLOYEES_MANAGE,
    remove: P.EMPLOYEES_MANAGE,
  },
  search: ['name', 'nameEn', 'code', 'email', 'phone'],
  // ?department= &status=active|on_leave|terminated
  filter: (e, q) => (!q.department || e.department === q.department) && (!q.status || e.status === q.status),
  serialize: (e) => {
    const user = db.all('users').find((u) => u.employeeId === e.id);
    return { ...e, user: user ? { id: user.id, email: user.email, roleId: user.roleId, active: user.active } : null };
  },
  validate: (body, existing) => {
    requireFields(body, ['name', 'department', 'position', 'hireDate']);
    ensureUnique('employees', 'code', body.code, existing?.id);
    ensureUnique('employees', 'nationalId', body.nationalId, existing?.id);
    if (body.email && !isEmail(body.email)) throw validationError({ email: 'email' });
    if (Number(body.salary) < 0) throw validationError({ salary: 'min' });
  },
  prepare: (body, existing) => ({
    code: body.code?.trim() || existing?.code || `EMP-${String(db.nextId('employees')).padStart(4, '0')}`,
    name: body.name.trim(),
    nameEn: body.nameEn?.trim() || '',
    email: body.email || '',
    phone: body.phone || '',
    nationalId: body.nationalId || '',
    department: body.department,
    position: body.position,
    salary: Number(body.salary) || 0,
    hireDate: String(body.hireDate).slice(0, 10),
    status: body.status || 'active',
    gender: body.gender || 'male',
    address: body.address || '',
  }),
  canDelete: (e) =>
    db.all('users').some((u) => u.employeeId === e.id)
      ? { code: 'EMPLOYEE_HAS_USER', message: 'Employee has a system user - delete the user first' }
      : null,
});

const userHandlers = crudHandlers({
  table: 'users',
  endpoints: ENDPOINTS.users,
  entity: 'user',
  permissions: { view: P.USERS_MANAGE, create: P.USERS_MANAGE, update: P.USERS_MANAGE, remove: P.USERS_MANAGE },
  search: ['name', 'nameEn', 'email'],
  filter: (u, q) => (!q.roleId || String(u.roleId) === String(q.roleId)) && (q.active === undefined || String(u.active) === q.active),
  serialize: (u) => {
    const employee = u.employeeId ? db.find('employees', u.employeeId) : null;
    return { ...serializeUser(u), employee: employee ? { id: employee.id, name: employee.name, nameEn: employee.nameEn, code: employee.code } : null };
  },
  validate: (body, existing, current) => {
    requireFields(body, ['name', 'email', 'roleId']);
    // Prevent locking yourself out (deactivating your own account or changing your own role).
    if (existing && current && existing.id === current.id && (body.active === false || String(body.roleId) !== String(existing.roleId))) {
      throw validationError({ roleId: 'self_lockout' });
    }
    if (!isEmail(body.email)) throw validationError({ email: 'email' });
    ensureUnique('users', 'email', body.email, existing?.id);
    if (!db.find('roles', body.roleId)) throw validationError({ roleId: 'invalid' });
    if (!existing && String(body.password || '').length < 6) throw validationError({ password: 'min' });
    if (existing && body.password && String(body.password).length < 6) throw validationError({ password: 'min' });
    if (body.employeeId) {
      const taken = db.all('users').find((u) => String(u.employeeId) === String(body.employeeId) && u.id !== existing?.id);
      if (taken) throw validationError({ employeeId: 'unique' });
    }
  },
  prepare: (body, existing) => {
    const row = {
      name: body.name.trim(),
      nameEn: body.nameEn?.trim() || '',
      email: String(body.email).trim().toLowerCase(),
      roleId: Number(body.roleId),
      employeeId: body.employeeId ? Number(body.employeeId) : null,
      active: body.active ?? true,
    };
    if (body.password) row.password = body.password;
    if (!existing) row.lastLoginAt = null;
    return row;
  },
  canDelete: (u, current) => (u.id === current.id ? { code: 'CANNOT_DELETE_SELF', message: 'You cannot delete your own account' } : null),
});

const roleHandlers = crudHandlers({
  table: 'roles',
  endpoints: ENDPOINTS.roles,
  entity: 'role',
  permissions: { view: [P.ROLES_MANAGE, P.USERS_MANAGE], create: P.ROLES_MANAGE, update: P.ROLES_MANAGE, remove: P.ROLES_MANAGE },
  search: ['name', 'nameEn', 'key'],
  defaultOrder: 'asc',
  serialize: (r) => ({ ...r, usersCount: db.where('users', (u) => u.roleId === r.id).length }),
  validate: (body, existing) => {
    if (existing?.isSystem) throw validationError({ name: 'system_role' });
    requireFields(body, ['name', 'key']);
    ensureUnique('roles', 'key', body.key, existing?.id);
    if (!Array.isArray(body.permissions)) throw validationError({ permissions: 'required' });
    if (body.permissions.some((p) => !VALID_PERMISSIONS.has(p))) throw validationError({ permissions: 'invalid' });
  },
  prepare: (body) => ({
    key: String(body.key).trim().toLowerCase().replace(/\s+/g, '_'),
    name: body.name.trim(),
    nameEn: body.nameEn?.trim() || '',
    description: body.description || '',
    descriptionEn: body.descriptionEn || '',
    permissions: [...new Set(body.permissions)],
    isSystem: false,
  }),
  canDelete: (r) => {
    if (r.isSystem) return { code: 'ROLE_IS_SYSTEM', message: 'System roles cannot be deleted' };
    return db.all('users').some((u) => u.roleId === r.id) ? { code: 'ROLE_IN_USE', message: 'Role is assigned to users' } : null;
  },
});

export const hrHandlers = [...employeeHandlers, ...userHandlers, ...roleHandlers];
