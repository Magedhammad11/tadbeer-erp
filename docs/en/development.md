# Development guide

## 1. Scripts

| Command | What it does |
| --- | --- |
| `npm install` | install dependencies |
| `npm run dev` | dev server on http://localhost:5173 (mock API included) |
| `npm run build` | production build into `dist/` |
| `npm run preview` | serve the production build |
| `npm run lint` | ESLint |
| `npm run seed` | regenerate the JSON demo data in `src/mocks/data` |

## 2. Adding a new module (step by step)

Example: an **Expenses** module.

1. **API path** - add to `src/api/endpoints.js`:
   ```js
   expenses: { list: '/expenses', detail: '/expenses/:id' },
   ```
2. **Service** - `src/api/services.js`: `export const expensesService = crud(ENDPOINTS.expenses);`
3. **Query keys** - `src/api/queryKeys.js`: `expenses: resource('expenses'),`
4. **Mock (until the backend exists)** - create `src/mocks/data/expenses.json`, import it in `src/mocks/db.js`, then add handlers:
   ```js
   export const expenseHandlers = crudHandlers({ table: 'expenses', endpoints: ENDPOINTS.expenses, entity: 'expense',
     permissions: { view: P.EXPENSES_VIEW, create: P.EXPENSES_MANAGE, update: P.EXPENSES_MANAGE, remove: P.EXPENSES_MANAGE },
     search: ['description'], validate: (body) => requireFields(body, ['amount', 'date']) });
   ```
   and register them in `src/mocks/handlers/index.js`.
5. **Permissions** - add keys in `src/config/permissions.js` (+ labels in `hr.json`).
6. **Hooks** - `src/features/expenses/hooks.js`: `export const expenseHooks = createCrudHooks(qk.expenses, expensesService);`
7. **Page** - `src/features/expenses/ExpensesPage.jsx` (copy the pattern of `features/inventory/ProductsPage.jsx`: `useListParams` + `DataTable` + modal form).
8. **Route** - `src/app/router.jsx`: `{ path: 'expenses', handle: { permission: P.EXPENSES_VIEW }, lazy: page(() => import('@/features/expenses/ExpensesPage')) }`
9. **Sidebar** - `src/config/navigation.js` + label in `locales/*/nav.json`.
10. **Translations** - `src/locales/ar/expenses.json` and `src/locales/en/expenses.json` (loaded automatically).

## 3. Patterns to reuse

### List page
```jsx
const { params, setParams, toggleSort } = useListParams({ pageSize: 10, sort: 'date', order: 'desc' });
const { data, isLoading, error, refetch } = productHooks.useList(params);

<SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} />
<DataTable columns={columns} rows={data?.data} loading={isLoading} error={error} onRetry={refetch}
  sort={{ sort: params.sort, order: params.order }} onSortChange={toggleSort}
  meta={data?.meta} onPageChange={(page) => setParams({ page })} />
```

### Advanced form (React Hook Form + Zod)
```jsx
const schema = z.object({
  name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
  price: z.coerce.number().min(0),
});
const { register, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
const save = productHooks.useSave();

const onSubmit = (values) => save.mutate({ id, values }, {
  onSuccess: () => toast.success(t('common:toast.created')),
  onError: (e) => applyServerErrors(e, setError),        // server 422 → field errors
});

<FormField label={t('common:labels.name')} required error={errors.name?.message}>
  {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
</FormField>
```
Dynamic line items use `useFieldArray` (see the sales invoice and purchase order forms). Totals always come from `src/lib/invoice-math.js`.

### Mutations that change money or stock
Invalidate `TRANSACTION_KEYS` (from `src/api/queryKeys.js`) so dashboards, balances and stock refresh.

## 4. Translations & RTL

- One JSON file per namespace and language: `src/locales/ar/<ns>.json`, `src/locales/en/<ns>.json` (auto-loaded).
- `const { t } = useTranslation('inventory'); t('products.title'); t('common:actions.save')`.
- Records with two names: `localizedName(entity, i18n.language)`.
- Formatting: `formatMoney`, `formatNumber`, `formatDate`, `formatPercent` (`src/lib/format.js`) - Arabic uses Latin digits for readability. Wrap numbers in the `num` class.
- RTL rules: use logical utilities (`ms-2` not `ml-2`, `text-start` not `text-left`, `start-0` not `left-0`); add `rtl:rotate-180` to directional icons.
- The language switch updates `<html lang dir>` instantly (`PreferencesContext`).

## 5. Theming

- Use tokens (`bg-surface`, `text-fg`, `text-muted`, `border-line`) instead of fixed colours so dark mode works automatically.
- Brand colours: `brand-50 … brand-950` in `src/styles/index.css` - change them to rebrand the whole app.
- Company name, tax rate, currency and receipt footer come from **Settings** (API), not from code.

## 6. Code conventions

- JavaScript + JSX, ES modules, the `@/` alias points to `src/`.
- Components: PascalCase files; hooks: `useX`; one default-exported page per file.
- Never call axios from a component - go through `services.js` + a TanStack Query hook.
- Hide UI the user cannot use (`can()`), but always rely on the server for the real check.
- Keep business calculations (totals, tax, status) in one shared place (`lib/invoice-math.js`, the backend).

## 7. Learning map - where each topic is implemented

| Topic | Where to look |
| --- | --- |
| **React Router** (nested + lazy routes, params, search params, `useMatches`) | `src/app/router.jsx`, `src/components/auth/guards.jsx`, `src/hooks/useListParams.js` |
| **Context API** | `src/contexts/AuthContext.jsx`, `src/contexts/PreferencesContext.jsx` |
| **Redux Toolkit** | `src/features/pos/posSlice.js`, `src/app/store.js` (persisted cart, held orders) |
| **TanStack Query** | `src/app/queryClient.js`, `src/hooks/createCrudHooks.js`, `src/features/*/hooks.js` (cache keys, invalidation, polling, `keepPreviousData`) |
| **API integration** | `src/api/*` (axios client, interceptors, services, endpoints) + `src/mocks/*` |
| **Protected routes** | `ProtectedRoute`, `GuestRoute`, `PermissionGate` in `src/components/auth/guards.jsx` |
| **Role-based access control** | `src/config/permissions.js`, `Can`, `useAuth().can`, roles matrix in `src/features/hr/RolesPage.jsx` |
| **Charts** | `src/components/charts/*`, `src/features/dashboard`, `src/features/reports` |
| **Advanced forms** | `src/features/inventory/ProductFormPage.jsx`, sales invoice / purchase order forms (`useFieldArray`), `src/features/finance/RecordPaymentModal.jsx`, POS payment |
| **Notifications** | `src/features/notifications/*`, `src/components/layout/NotificationsMenu.jsx` (polling) |
