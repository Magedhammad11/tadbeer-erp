import { qk } from '@/api/queryKeys';
import { employeesService, usersService, rolesService } from '@/api/services';
import { createCrudHooks } from '@/hooks/createCrudHooks';

/**
 * HR & access-control query hooks.
 * - employees carry a `user` summary  -> refresh them when users change
 * - roles carry `usersCount`          -> refresh them when users change
 * - users carry their role name       -> refresh them when roles change
 */
export const employeeHooks = createCrudHooks(qk.employees, employeesService, { invalidate: [qk.users.all, qk.dashboard.all] });
export const userHooks = createCrudHooks(qk.users, usersService, { invalidate: [qk.employees.all, qk.roles.all] });
export const roleHooks = createCrudHooks(qk.roles, rolesService, { invalidate: [qk.users.all] });
