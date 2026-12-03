<div dir="rtl">

# دليل التطوير

## 1. الأوامر

| الأمر | الوظيفة |
| --- | --- |
| `npm install` | تثبيت الحزم |
| `npm run dev` | تشغيل خادم التطوير على http://localhost:5173 (مع الـ API الوهمي) |
| `npm run build` | بناء نسخة الإنتاج في مجلد `dist/` |
| `npm run preview` | تشغيل نسخة الإنتاج محلياً |
| `npm run lint` | فحص الكود بـ ESLint |
| `npm run seed` | إعادة توليد بيانات JSON التجريبية في `src/mocks/data` |

## 2. إضافة وحدة جديدة خطوة بخطوة

مثال: وحدة **المصروفات**.

1. **مسار الـ API** - أضف في `src/api/endpoints.js`:

</div>

```js
expenses: { list: '/expenses', detail: '/expenses/:id' },
```

<div dir="rtl">

2. **الـ Service** - في `src/api/services.js`: `export const expensesService = crud(ENDPOINTS.expenses);`
3. **مفاتيح الكاش** - في `src/api/queryKeys.js`: `expenses: resource('expenses'),`
4. **الـ Mock (لحين تجهيز الباك إند)** - أنشئ `src/mocks/data/expenses.json` واستورده في `src/mocks/db.js`، ثم أضف الـ handlers وسجّلها في `src/mocks/handlers/index.js`:

</div>

```js
export const expenseHandlers = crudHandlers({ table: 'expenses', endpoints: ENDPOINTS.expenses, entity: 'expense',
  permissions: { view: P.EXPENSES_VIEW, create: P.EXPENSES_MANAGE, update: P.EXPENSES_MANAGE, remove: P.EXPENSES_MANAGE },
  search: ['description'], validate: (body) => requireFields(body, ['amount', 'date']) });
```

<div dir="rtl">

5. **الصلاحيات** - أضف المفاتيح في `src/config/permissions.js` (وأسماءها في `hr.json`).
6. **الـ Hooks** - `src/features/expenses/hooks.js`: `export const expenseHooks = createCrudHooks(qk.expenses, expensesService);`
7. **الصفحة** - `src/features/expenses/ExpensesPage.jsx` (انسخ نمط `features/inventory/ProductsPage.jsx`: `useListParams` + `DataTable` + نموذج في Modal).
8. **المسار** - في `src/app/router.jsx`: `{ path: 'expenses', handle: { permission: P.EXPENSES_VIEW }, lazy: page(() => import('@/features/expenses/ExpensesPage')) }`
9. **القائمة الجانبية** - `src/config/navigation.js` + الاسم في `locales/*/nav.json`.
10. **الترجمة** - `src/locales/ar/expenses.json` و`src/locales/en/expenses.json` (تُحمّل تلقائياً).

## 3. أنماط جاهزة لإعادة الاستخدام

### صفحة قائمة

</div>

```jsx
const { params, setParams, toggleSort } = useListParams({ pageSize: 10, sort: 'date', order: 'desc' });
const { data, isLoading, error, refetch } = productHooks.useList(params);

<SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} />
<DataTable columns={columns} rows={data?.data} loading={isLoading} error={error} onRetry={refetch}
  sort={{ sort: params.sort, order: params.order }} onSortChange={toggleSort}
  meta={data?.meta} onPageChange={(page) => setParams({ page })} />
```

<div dir="rtl">

### نموذج متقدم (React Hook Form + Zod)

</div>

```jsx
const schema = z.object({
  name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
  price: z.coerce.number().min(0),
});
const { register, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
const save = productHooks.useSave();

const onSubmit = (values) => save.mutate({ id, values }, {
  onSuccess: () => toast.success(t('common:toast.created')),
  onError: (e) => applyServerErrors(e, setError),        // أخطاء 422 من الخادم ← أسفل الحقول
});

<FormField label={t('common:labels.name')} required error={errors.name?.message}>
  {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
</FormField>
```

<div dir="rtl">

أسطر الفواتير الديناميكية تستخدم `useFieldArray` (راجع نموذج فاتورة المبيعات وأمر الشراء). الإجماليات دائماً من `src/lib/invoice-math.js`.

### العمليات التي تغيّر المال أو المخزون
أبطل `TRANSACTION_KEYS` (من `src/api/queryKeys.js`) حتى تتحدث لوحة التحكم والأرصدة والمخزون.

## 4. الترجمة والاتجاه (RTL)

- ملف JSON لكل namespace ولغة: `src/locales/ar/<ns>.json` و`src/locales/en/<ns>.json` (تُحمّل تلقائياً).
- `const { t } = useTranslation('inventory'); t('products.title'); t('common:actions.save')`.
- السجلات ذات الاسمين: `localizedName(entity, i18n.language)`.
- التنسيق: `formatMoney` و`formatNumber` و`formatDate` و`formatPercent` (`src/lib/format.js`) - العربية تستخدم الأرقام اللاتينية لسهولة القراءة في الجداول. ضع الأرقام داخل class اسمه `num`.
- قواعد RTL: استخدم الخصائص المنطقية (`ms-2` بدلاً من `ml-2`، `text-start` بدلاً من `text-left`، `start-0` بدلاً من `left-0`)، وأضف `rtl:rotate-180` للأيقونات الاتجاهية.
- زر تغيير اللغة يحدّث `<html lang dir>` فوراً (`PreferencesContext`).

## 5. المظهر والألوان

- استخدم الـ tokens (`bg-surface`، `text-fg`، `text-muted`، `border-line`) بدلاً من الألوان الثابتة حتى يعمل الوضع الداكن تلقائياً.
- ألوان الهوية: `brand-50 … brand-950` في `src/styles/index.css` - غيّرها لتغيير هوية التطبيق بالكامل.
- اسم الشركة ونسبة الضريبة والعملة وتذييل الإيصال تأتي من **الإعدادات** (API) وليس من الكود.

## 6. معايير كتابة الكود

- JavaScript + JSX بنظام ES modules، والاختصار `@/` يشير إلى `src/`.
- المكونات بأسماء PascalCase، والـ hooks تبدأ بـ `use`، وصفحة واحدة default export في كل ملف.
- لا تستدعِ axios من المكونات مباشرة - استخدم `services.js` + hook من TanStack Query.
- أخفِ ما لا يملك المستخدم صلاحيته (`can()`)، لكن الاعتماد الحقيقي دائماً على تحقق الخادم.
- اجعل حسابات العمل (الإجماليات، الضريبة، الحالة) في مكان واحد مشترك (`lib/invoice-math.js` والباك إند).

## 7. خريطة التعلّم - أين يوجد كل موضوع في المشروع

| الموضوع | أين تجده |
| --- | --- |
| **React Router** (مسارات متداخلة و lazy، params، search params، `useMatches`) | `src/app/router.jsx`، `src/components/auth/guards.jsx`، `src/hooks/useListParams.js` |
| **Context API** | `src/contexts/AuthContext.jsx`، `src/contexts/PreferencesContext.jsx` |
| **Redux Toolkit** | `src/features/pos/posSlice.js`، `src/app/store.js` (سلة محفوظة وطلبات معلقة) |
| **TanStack Query** | `src/app/queryClient.js`، `src/hooks/createCrudHooks.js`، `src/features/*/hooks.js` (المفاتيح، الإبطال، polling، `keepPreviousData`) |
| **API Integration** | `src/api/*` (axios، interceptors، services، endpoints) + `src/mocks/*` |
| **Protected Routes** | `ProtectedRoute` و`GuestRoute` و`PermissionGate` في `src/components/auth/guards.jsx` |
| **Role-Based Access Control** | `src/config/permissions.js`، `Can`، `useAuth().can`، مصفوفة الأدوار في `src/features/hr/RolesPage.jsx` |
| **Charts** | `src/components/charts/*`، `src/features/dashboard`، `src/features/reports` |
| **Advanced Forms** | `src/features/inventory/ProductFormPage.jsx`، نماذج فاتورة المبيعات وأمر الشراء (`useFieldArray`)، `src/features/finance/RecordPaymentModal.jsx`، دفع نقطة البيع |
| **Notifications** | `src/features/notifications/*`، `src/components/layout/NotificationsMenu.jsx` (polling) |

</div>
