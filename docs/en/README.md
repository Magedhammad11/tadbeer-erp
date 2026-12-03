# Tadbeer ERP - Documentation (English)

## 1. What is it?

Tadbeer ERP is a web-based company management system for a trading / distribution business. It covers:

| Module | Highlights |
| --- | --- |
| **Dashboard** | KPIs with trends, 12-month revenue & profit, sales by category, top products, payment methods, recent invoices, low stock, activity feed |
| **Point of Sale** | full-screen POS, barcode scanning, categories, cart with discounts, held orders, cash/card/wallet/split payments, change calculation, 80 mm receipts, keyboard shortcuts |
| **Inventory** | products (pricing, margin, barcode, opening stock), categories, multiple warehouses, stock adjustments & transfers, full movement log, low-stock alerts |
| **Sales** | sales invoices with dynamic line items, stock validation, partial payments, printable invoices, cancellation (returns stock) |
| **Purchases** | purchase orders (draft → ordered → received), receiving adds stock and updates cost, supplier payments |
| **Customers & suppliers** | profiles, balances, credit limits, account statements with running balance |
| **Invoices & payments** | all open invoices in one place, receivables / payables, customer receipts and supplier payments |
| **Reports** | sales, inventory valuation, purchases, profit & loss, top customers - with charts, CSV export and printing |
| **Employees & permissions** | employees, system users, roles with a permission matrix (RBAC) |
| **Notifications** | low stock, overdue invoices, received purchases - live badge in the top bar |
| **Settings** | company info, currency, VAT rate, numbering prefixes, receipt footer, theme & language, demo-data reset |

Everything works in **Arabic (RTL, default)** and **English (LTR)**, in **light and dark** mode, and on desktop, tablet and mobile.

## 2. Requirements

- Node.js 20+ (tested with Node 24)
- npm 10+

## 3. Getting started

```bash
npm install          # install dependencies
npm run dev          # start on http://localhost:5173
```

Demo accounts (also clickable on the login page):

| Role | Email | Password |
| --- | --- | --- |
| System admin | admin@tadbeer.test | admin123 |
| General manager | manager@tadbeer.test | manager123 |
| Accountant | accountant@tadbeer.test | account123 |
| Cashier | cashier@tadbeer.test | cashier123 |
| Storekeeper | store@tadbeer.test | store123 |
| HR officer | hr@tadbeer.test | hr123 |

Try signing in with different roles - the sidebar, pages and buttons adapt to each role's permissions.

## 4. Configuration (`.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | base URL of the REST API |
| `VITE_USE_MOCK_API` | `true` | `true` = in-browser mock API with JSON data, `false` = real backend |

See [api.md](api.md) for connecting a real backend and database.

## 5. Build & deploy

```bash
npm run build     # outputs static files to dist/
npm run preview   # check the production build locally
```

`dist/` can be hosted on any static host (Nginx, Netlify, Vercel, IIS, S3 …). Configure the host to serve `index.html`
for unknown paths (SPA fallback) because the app uses client-side routing.
With `VITE_USE_MOCK_API=true` the production build still works as a self-contained demo.

## 6. Documentation map

| Document | Content |
| --- | --- |
| [modules.md](modules.md) | user guide for every module, including the POS |
| [architecture.md](architecture.md) | stack, folders, data flow, state management, routing, design system |
| [api.md](api.md) | every endpoint, request/response shapes, error codes, switching to a real database |
| [rbac.md](rbac.md) | authentication, permissions, roles, protecting routes and buttons |
| [development.md](development.md) | scripts, adding a module, form/table patterns, i18n/RTL, theming, learning map |
