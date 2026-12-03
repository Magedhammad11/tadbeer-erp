# Authentication & role-based access control (RBAC)

## 1. Sign-in flow

1. `LoginPage` validates the form (Zod) and calls `useAuth().login({ email, password })`.
2. `POST /auth/login` returns `{ token, user, permissions }`. The token is stored in `localStorage` (`tadbeer.token`).
3. Every request sends `Authorization: Bearer <token>` (`src/api/client.js`).
4. On reload, `AuthProvider` calls `GET /auth/me` to restore the session.
5. Any `401` response dispatches `auth:unauthorized` → the user is signed out with a "session expired" toast.

> Mock tokens are not real JWTs. A real backend should issue signed JWTs (or session cookies) with an expiry.

## 2. Permissions

All keys are defined once in `src/config/permissions.js` and used by **both** the UI and the API:

| Group | Permissions |
| --- | --- |
| Dashboard | `dashboard.view` |
| Inventory | `products.view`, `products.create`, `products.update`, `products.delete`, `inventory.adjust`, `warehouses.manage` |
| Sales | `sales.view`, `sales.create`, `sales.cancel`, `pos.access` |
| Purchases | `purchases.view`, `purchases.create`, `purchases.receive` |
| Customers & suppliers | `customers.view`, `customers.manage`, `suppliers.view`, `suppliers.manage` |
| Finance | `payments.view`, `payments.create` |
| Reports | `reports.view` |
| HR & access | `employees.view`, `employees.manage`, `users.manage`, `roles.manage` |
| Settings | `settings.manage` |

`'*'` grants everything (system administrator).

## 3. Default roles (demo data)

| Role | Demo account | Can do |
| --- | --- | --- |
| System administrator | `admin@tadbeer.test` / `admin123` | everything (`*`) |
| General manager | `manager@tadbeer.test` / `manager123` | everything except users, roles and settings |
| Accountant | `accountant@tadbeer.test` / `account123` | dashboard, invoices & payments, reports, read-only sales/purchases/partners |
| Cashier | `cashier@tadbeer.test` / `cashier123` | POS, view sales, manage customers |
| Storekeeper | `store@tadbeer.test` / `store123` | products, stock adjustments, warehouses, receive purchases |
| HR officer | `hr@tadbeer.test` / `hr123` | employees |

Roles and their permissions are editable at **Employees & Access → Roles & permissions** (permission matrix). System roles are read-only.

## 4. Enforcing permissions in the UI

```jsx
// 1) Routes - src/app/router.jsx
{ path: 'hr/users', handle: { permission: P.USERS_MANAGE }, lazy: ... }

// 2) Sidebar - src/config/navigation.js (items are hidden automatically)
{ key: 'users', path: '/hr/users', icon: UserCog, permission: P.USERS_MANAGE }

// 3) Buttons / sections
const { can } = useAuth();
{can(P.PRODUCTS_CREATE) && <LinkButton to="/inventory/products/new">Add</LinkButton>}

<Can permission={P.PAYMENTS_CREATE}><RecordPaymentButton /></Can>
```

A permission list means *any of them*: `can([P.SALES_VIEW, P.POS_ACCESS])`.

## 5. Enforcing permissions on the server

The UI only hides things - **the API must check every request**. The mock does it with
`route(permission, resolver)` in `src/mocks/utils.js`; see the permission column in [api.md](api.md).
Business rules are also enforced server-side (e.g. you cannot deactivate your own account, delete a role in use, or cancel an invoice with payments).

## 6. Adding a new permission

1. Add the key to `PERMISSIONS` and to a group in `PERMISSION_GROUPS` (`src/config/permissions.js`).
2. Add its label in `src/locales/{ar,en}/hr.json` → `permissions.<key with . replaced by _>`.
3. Use it in the route `handle`, the navigation item and/or `can()` checks.
4. Check it in the backend endpoint.
5. Grant it to roles from the Roles screen (or in `roles.json` / the seed script).
