# API reference & backend integration

The frontend talks to a REST API. During development that API is **simulated in the browser** by
[MSW (Mock Service Worker)](https://mswjs.io) using JSON files as a temporary database. A real backend
only has to implement the same endpoints - **the React code does not change**.

```
React page ──> TanStack Query hook ──> src/api/services.js ──> src/api/client.js (axios)
                                                                  │
                                       VITE_USE_MOCK_API=true  ───┼──> MSW handlers (src/mocks) ──> JSON data (src/mocks/data)
                                       VITE_USE_MOCK_API=false ───┴──> Real backend (VITE_API_BASE_URL) ──> Database
```

## 1. Where things live

| File | Role |
| --- | --- |
| `src/api/endpoints.js` | **Every endpoint path** (the single place to change URLs). Used by the services *and* the mock server. |
| `src/api/client.js` | Axios instance: base URL, `Authorization: Bearer` header, error normalisation, auto sign-out on 401. |
| `src/api/services.js` | One service object per resource (`productsService.list(params)` …). Components never call axios directly. |
| `src/api/queryKeys.js` | TanStack Query keys + `TRANSACTION_KEYS` (what to refresh after a sale/purchase/payment). |
| `src/mocks/data/*.json` | Temporary database - one JSON file per table. |
| `src/mocks/db.js` | Loads the JSON files, keeps changes in `localStorage` (`tadbeer.mockdb.v1`). |
| `src/mocks/handlers/*.js` | Mock endpoints with the same business rules a real backend needs. |
| `src/mocks/serializers.js` | Response shapes (computed fields such as `status`, `remaining`, `totalStock`). |
| `scripts/generate-seed.mjs` | Regenerates the JSON data (`npm run seed`). |

## 2. Connecting a real backend / database

1. Build the API with the same paths and JSON shapes described below (any stack: Node/Express, NestJS, Laravel, ASP.NET, Django …).
   If your paths are different, edit **only** `src/api/endpoints.js`.
2. Edit `.env`:
   ```env
   VITE_API_BASE_URL=https://api.your-company.com/api
   VITE_USE_MOCK_API=false
   ```
3. If a response shape differs (e.g. your API returns `items` instead of `data`), adapt it in `src/api/services.js` - one place for the whole app.
4. The login endpoint must return `token`, `user` and `permissions`; the server must enforce the same permission keys (see [rbac.md](rbac.md)).
5. Optional clean-up once the backend is live: delete `src/mocks`, `public/mockServiceWorker.js`, the `msw` dev dependency and the `seed` script.

**CORS during development:** either enable CORS on the API or proxy through Vite:

```js
// vite.config.js
server: { proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } } }
```
(keep `VITE_API_BASE_URL=/api` in that case).

## 3. Conventions

| Topic | Convention |
| --- | --- |
| Auth | `Authorization: Bearer <token>` on every request except login. A `401` signs the user out. |
| List | `GET /resource?page=1&pageSize=10&search=&sort=field&order=asc\|desc&<filters>` → `{ data: [...], meta: { page, pageSize, total, totalPages } }`. `pageSize=all` returns everything (used by dropdowns). |
| Detail | `GET /resource/:id` → `{ data: {...} }` |
| Create | `POST /resource` → `201 { data: {...} }` |
| Update | `PUT /resource/:id` → `{ data: {...} }` |
| Delete | `DELETE /resource/:id` → `{ ok: true }` |
| Errors | `4xx/5xx` → `{ code, message, errors? }`. `errors` is `{ field: rule }` for validation (`422`) - the forms show it under the field. `code` is translated by `src/locales/*/errors.json`. |
| Dates | ISO 8601 strings. Date filters `from` / `to` are `YYYY-MM-DD` (inclusive). |
| Money | Numbers with 2 decimals. Totals use `src/lib/invoice-math.js`: `line = qty × price − discount`, `tax = (subtotal − discount) × taxRate%`. |
| Names | Translatable records have `name` (Arabic) and `nameEn`. |

## 4. Endpoints

`Permission` = the permission key the server checks (a list means *any of them*). `auth` = any signed-in user.

### Authentication
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| POST | `/auth/login` | public | `{ email, password }` → `{ data: { token, user, permissions } }` |
| GET | `/auth/me` | auth | `{ data: { user, permissions } }` |
| POST | `/auth/logout` | auth | |
| POST | `/auth/change-password` | auth | `{ currentPassword, newPassword }` |

### Dashboard & reports
| Method | Path | Permission | Params |
| --- | --- | --- | --- |
| GET | `/dashboard/summary` | `dashboard.view` | KPIs, 12-month trend, sales by category, top products, payment methods, recent invoices, low stock, activity |
| GET | `/reports/sales` | `reports.view` | `from, to, groupBy=day\|month, warehouseId, source` |
| GET | `/reports/inventory` | `reports.view` | `warehouseId, categoryId` |
| GET | `/reports/purchases` | `reports.view` | `from, to, groupBy` |
| GET | `/reports/profit-loss` | `reports.view` | `from, to` - revenue excludes VAT; expenses = monthly payroll, prorated for partial months |
| GET | `/reports/customers` | `reports.view` | `from, to` |

### Inventory
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/products` | `products.view`, `pos.access`, `sales.create`, `purchases.create` | filters: `search, categoryId, status=in\|low\|out, active, warehouseId` (adds `available`), `inStock=true` |
| GET | `/products/:id` | same | includes `stock` per warehouse, `totalStock`, `stockStatus`, `stockValue` |
| GET | `/products/lookup/:code` | `products.view`, `pos.access` | find by barcode or SKU (barcode scanners) |
| POST | `/products` | `products.create` | body: `name, nameEn, sku, barcode, categoryId, unit, cost, price, minStock, description, active, openingStock: { [warehouseId]: qty }` |
| PUT | `/products/:id` | `products.update` | same body (stock is changed only through adjustments) |
| DELETE | `/products/:id` | `products.delete` | `PRODUCT_IN_USE` if used in invoices |
| GET/POST | `/categories` | auth / `products.create` | |
| PUT/DELETE | `/categories/:id` | `products.update` / `products.delete` | `CATEGORY_IN_USE` |
| GET/POST | `/warehouses` | auth / `warehouses.manage` | |
| PUT/DELETE | `/warehouses/:id` | `warehouses.manage` | `WAREHOUSE_NOT_EMPTY`, `WAREHOUSE_IS_DEFAULT` |
| GET | `/stock-movements` | `products.view` | `productId, warehouseId, type, from, to, search` |
| POST | `/stock-movements/adjust` | `inventory.adjust` | `{ productId, warehouseId, qty (+/-), note }` |
| POST | `/stock-movements/transfer` | `inventory.adjust` | `{ productId, fromWarehouseId, toWarehouseId, qty, note }` |

### Sales & POS
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/sales-invoices` | `sales.view` | `search, status=paid\|partial\|unpaid\|overdue\|cancelled, source=pos\|backoffice, customerId, createdBy, from, to` |
| GET | `/sales-invoices/:id` | `sales.view`, `pos.access` | includes `items`, `payments`, `warehouse` |
| POST | `/sales-invoices` | `sales.create` | `{ customerId, warehouseId, date, dueDate, items: [{ productId, qty, price, discount }], discount, notes, payment?: { amount, method, reference } }` |
| POST | `/sales-invoices/:id/cancel` | `sales.cancel` | `{ reason }` - returns the stock; blocked when the invoice has payments |
| POST | `/pos/checkout` | `pos.access` | `{ customerId?, warehouseId, items[], discount, payments: [{ method, amount, reference }], notes }` → `{ data: invoice, change, tendered }` |

Server rules for a sale (both endpoints): validate stock per warehouse (`INSUFFICIENT_STOCK` with `errors.shortages`), snapshot product name/cost on the line,
compute totals with the company tax rate, decrement stock, write `stock-movements`, record payments (cash reduced by the change), raise a `low_stock`
notification when a product crosses its minimum, and log the activity. The walk-in customer must pay in full (`WALKIN_MUST_PAY_FULL`).

### Purchases
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/purchase-orders` | `purchases.view` | `search, status=draft\|ordered\|received\|cancelled, paymentStatus, supplierId, from, to` |
| GET | `/purchase-orders/:id` | `purchases.view` | |
| POST | `/purchase-orders` | `purchases.create` | `{ supplierId, warehouseId, date, expectedDate, items: [{ productId, qty, price, discount }], discount, notes, status: draft\|ordered }` |
| PUT | `/purchase-orders/:id` | `purchases.create` | only `draft` / `ordered` (`ORDER_LOCKED`) |
| POST | `/purchase-orders/:id/receive` | `purchases.receive` | adds stock, updates product cost, notification |
| POST | `/purchase-orders/:id/cancel` | `purchases.create` | |

### Customers & suppliers
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/customers` | `customers.view`, `pos.access`, `sales.create`, `payments.view` | `search, type, city, active, withBalance=true`; rows include `totalSales, balance, invoicesCount, lastInvoiceAt, hasTransactions` (true = cannot be deleted) |
| POST | `/customers` | `customers.manage`, `pos.access` | |
| PUT/DELETE | `/customers/:id` | `customers.manage` | `PARTNER_HAS_TRANSACTIONS`, `WALKIN_PROTECTED` |
| GET | `/customers/:id/statement` | `customers.view`, `payments.view` | `{ entries: [{ date, kind: invoice\|payment, reference, refId, debit, credit, balance }], totals }` |
| GET | `/suppliers` | `suppliers.view`, `purchases.create`, `payments.view` | rows include `totalPurchases, balance, ordersCount, lastOrderAt` |
| POST/PUT/DELETE | `/suppliers[/:id]` | `suppliers.manage` | |
| GET | `/suppliers/:id/statement` | `suppliers.view`, `payments.view` | |

### Invoices & payments
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/invoices` | `payments.view` | unified sales invoices + received purchase orders; `type=sale\|purchase, status, search, from, to`; `meta.summary = { receivable, payable, overdueCount }` |
| GET | `/payments` | `payments.view` | `type=receipt\|disbursement, method, partyType, partyId, from, to, search`; `meta.summary = { received, paid }` |
| GET | `/payments/:id` | `payments.view` | |
| POST | `/payments` | `payments.create` | `{ invoiceType: sale\|purchase, invoiceId, amount, method, date, reference, notes }` - `AMOUNT_EXCEEDS_BALANCE` |

### HR & access control
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/employees` | `employees.view`, `users.manage` | `search, department, status` |
| POST/PUT/DELETE | `/employees[/:id]` | `employees.manage` | `EMPLOYEE_HAS_USER` |
| GET/POST/PUT/DELETE | `/users[/:id]` | `users.manage` | password min 6; cannot delete / lock out yourself |
| GET | `/roles` | `roles.manage`, `users.manage` | rows include `usersCount` |
| POST/PUT/DELETE | `/roles[/:id]` | `roles.manage` | `{ key, name, nameEn, description, permissions: [] }`; system roles are read-only |

### Notifications, activity & settings
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/notifications` | auth | `unread=true, type`; only notifications whose `permission` the user has |
| GET | `/notifications/unread-count` | auth | `{ data: { count } }` (polled every 30 s) |
| POST | `/notifications/:id/read` | auth | |
| POST | `/notifications/read-all` | auth | |
| GET | `/activities` | `dashboard.view` | `limit, entity` |
| GET | `/settings` | auth | company info, `currency`, `taxRate`, prefixes, `defaultWarehouseId`, `lowStockAlerts`, receipt footers |
| PUT | `/settings` | `settings.manage` | |
| POST | `/system/reset` | `settings.manage` | **mock only** - restores the JSON data |

## 5. Error codes

| Code | HTTP | Meaning |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | missing / invalid token |
| `INVALID_CREDENTIALS` | 401 | wrong email or password |
| `ACCOUNT_DISABLED` | 403 | user is inactive |
| `FORBIDDEN` | 403 | missing permission |
| `NOT_FOUND` | 404 | |
| `VALIDATION_ERROR` | 422 | see `errors: { field: rule }` - rules: `required, unique, email, min, invalid, incorrect, self_lockout, same_warehouse, not_zero, system_role, range` |
| `INSUFFICIENT_STOCK` | 400 | `errors.shortages: [{ productId, name, available, requested }]` |
| `WALKIN_MUST_PAY_FULL`, `OVERPAYMENT` | 400 | POS payment rules |
| `INVOICE_HAS_PAYMENTS`, `ALREADY_CANCELLED`, `INVOICE_CANCELLED` | 400 | invoice state rules |
| `ORDER_LOCKED`, `ORDER_NOT_RECEIVED` | 400 | purchase order state rules |
| `AMOUNT_EXCEEDS_BALANCE` | 400 | payment larger than the remaining balance |
| `PRODUCT_IN_USE`, `CATEGORY_IN_USE`, `WAREHOUSE_NOT_EMPTY`, `WAREHOUSE_IS_DEFAULT`, `PARTNER_HAS_TRANSACTIONS`, `WALKIN_PROTECTED`, `EMPLOYEE_HAS_USER`, `CANNOT_DELETE_SELF`, `ROLE_IS_SYSTEM`, `ROLE_IN_USE` | 400 | delete protection |

## 6. The temporary JSON database

- Tables: `categories, warehouses, products, customers, suppliers, employees, roles, users, salesInvoices, purchaseOrders, payments, stockMovements, notifications, activities, settings, meta`.
- `npm run seed` regenerates 12 months of realistic data dated relative to today (deterministic).
- Changes made in the app are saved in the browser (`localStorage` key `tadbeer.mockdb.v1`). **Settings → Reset demo data** restores the files.
- After editing a JSON file by hand, change `meta.json → generatedAt` (or run `npm run seed`) so browsers drop their saved copy.
- Product stock is stored per warehouse: `"stock": { "1": 120, "2": 40, "3": 0 }`.
- Invoice `status` stores only `cancelled`; `paid / partial / unpaid / overdue` is derived from `total`, `paid` and `dueDate` (see `src/mocks/serializers.js`). A database implementation can compute it the same way (SQL view or computed column).
