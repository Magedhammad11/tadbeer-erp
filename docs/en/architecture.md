# Architecture

## 1. Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Build / dev server | **Vite 7** | Fast HMR, code-splitting, env files |
| UI | **React 19** (JavaScript) | |
| Routing | **React Router 7** (data router, lazy routes) | Code-splitting per page, route `handle` for permissions |
| Server state | **TanStack Query 5** | Caching, background refetch, invalidation after mutations, polling |
| Client state | **Context API** (auth, preferences) + **Redux Toolkit** (POS cart) | Context for simple global values; Redux for the complex, persisted POS cart |
| Forms | **React Hook Form + Zod** | Performant forms, schema validation, server errors mapped to fields |
| Charts | **Recharts 3** | Declarative charts, RTL-aware wrappers |
| Styling | **Tailwind CSS 4** + design tokens | Logical (RTL-safe) utilities, light/dark tokens |
| i18n | **i18next / react-i18next** | Arabic (RTL, default) + English (LTR) |
| HTTP | **Axios** | Interceptors for token, errors and 401 |
| Mock backend | **MSW 2** + JSON files | Realistic network layer until the real backend exists |
| Icons / toasts | lucide-react / sonner | |

## 2. Folder structure

```
├── public/                     static files + mockServiceWorker.js (MSW)
├── scripts/generate-seed.mjs   generates src/mocks/data/*.json
├── docs/                       documentation (ar / en)
└── src/
    ├── main.jsx                starts MSW (if enabled) then renders <App/>
    ├── App.jsx                 providers: Query → Redux → Preferences → Auth → Router
    ├── app/                    router.jsx, queryClient.js, store.js
    ├── api/                    endpoints.js, client.js, services.js, queryKeys.js
    ├── config/                 env.js, permissions.js (RBAC), navigation.js (sidebar)
    ├── contexts/               AuthContext.jsx, PreferencesContext.jsx
    ├── hooks/                  useListParams, createCrudHooks, useLookups, useDocumentTitle
    ├── lib/                    format (money/dates), invoice-math, errors, storage, utils
    ├── i18n/ + locales/        i18next setup + ar/en JSON per namespace
    ├── styles/index.css        Tailwind + design tokens (light/dark) + print rules
    ├── components/
    │   ├── ui/                 design system: Button, Input, DataTable, Modal, StatCard …
    │   ├── layout/             AppLayout, Sidebar, Topbar, NotificationsMenu, Logo
    │   ├── auth/guards.jsx     ProtectedRoute, GuestRoute, PermissionGate, Can, HomeRedirect
    │   ├── charts/             chart kit (cards, tooltip, palette, RTL helpers)
    │   └── common/             ProductThumb, PlaceholderPage
    ├── features/               one folder per business module (pages + hooks + components)
    │   ├── auth/ dashboard/ inventory/ sales/ purchases/ partners/ finance/
    │   ├── hr/ reports/ notifications/ settings/ pos/ errors/
    └── mocks/                  MSW: db.js, utils.js, serializers.js, handlers/, data/*.json
```

**Feature-first:** everything a module needs (pages, hooks, sub-components, Redux slice) lives in `src/features/<module>`. Shared building blocks live in `components/`, `hooks/` and `lib/`.

## 3. Data flow

```mermaid
flowchart LR
  Page[Page component] -->|useQuery / useMutation| Hooks[feature hooks.js]
  Hooks --> Services[api/services.js]
  Services --> Client[api/client.js axios]
  Client -->|mock on| MSW[mocks/handlers] --> DB[(JSON + localStorage)]
  Client -->|mock off| API[(Real REST API)]
  Hooks -.invalidate.-> Cache[(TanStack Query cache)]
```

- **Reading:** a page calls a hook (`productHooks.useList(params)`), the hook calls a service, the result is cached by query key (`['products','list',params]`).
- **Writing:** mutations call the service and then invalidate related keys. Money/stock operations invalidate `TRANSACTION_KEYS` so stock levels, balances, dashboards and reports refresh everywhere.
- **List state in the URL:** `useListParams` stores page, page size, search, sort and filters in the query string - filtered pages can be shared and survive reloads.
- **Errors:** the axios interceptor converts every failure into `ApiError { status, code, message, errors }`. One `MutationCache.onError` shows a translated toast; forms call `applyServerErrors` to show field errors.

## 4. State management - what goes where

| State | Tool | Examples |
| --- | --- | --- |
| Server data | TanStack Query | products, invoices, reports, notifications (polled every 30 s) |
| Session | `AuthContext` | user, permissions, `login`, `logout`, `can()` |
| UI preferences | `PreferencesContext` | language + direction, theme, sidebar collapsed (localStorage) |
| POS cart | Redux Toolkit `posSlice` | items, customer, discounts, held orders (persisted in localStorage) |
| Form state | React Hook Form | all create/edit forms |
| List filters | URL query string | `?status=low&categoryId=3&page=2` |

## 5. Routing & protection

`src/app/router.jsx` defines every route with lazy loading:

```js
{ path: 'inventory', handle: { permission: P.PRODUCTS_VIEW }, children: [
  { path: 'products/new', handle: { permission: P.PRODUCTS_CREATE }, lazy: page(() => import('@/features/inventory/ProductFormPage')) },
]}
```

- `ProtectedRoute` → redirects anonymous users to `/login` (and back afterwards).
- `PermissionGate` (inside `AppLayout`) checks **every matched route's** `handle.permission` and shows a 403 page if one is missing.
- `HomeRedirect` sends each role to the first page it can open (cashiers land on the POS).
- `/pos` is outside `AppLayout` (full-screen) but uses the same guards.

## 6. Design system

- Tokens in `src/styles/index.css`: `bg-app`, `bg-surface`, `bg-surface-2/3`, `text-fg`, `text-muted`, `border-line` (redefined under `.dark`) + `brand-*` and `navy-*` palettes.
- Components in `src/components/ui` (import from `@/components/ui`). Pages never style raw inputs/tables - they compose `FormField`, `Input`, `Select`, `Combobox`, `DataTable`, `Modal`, `StatCard`, `StatusBadge`, `Money` …
- RTL: only logical utilities (`ms-*`, `pe-*`, `start-*`, `text-start`, `border-s`); direction-dependent icons use `rtl:rotate-180`.
- Printing: wrap a document in `.print-area` and call `window.print()` - everything else is hidden (invoices, receipts, statements, reports).

## 7. Performance notes

- Every page is a separate chunk (lazy routes); vendor libraries are split (`react`, `query`, `charts`, `forms`, `i18n`).
- The mock API chunk (MSW + JSON) loads only when `VITE_USE_MOCK_API=true`.
- Lists use `placeholderData: keepPreviousData` so paging/filtering does not flash.
- The POS loads the product catalogue once per warehouse and filters locally for instant search.
