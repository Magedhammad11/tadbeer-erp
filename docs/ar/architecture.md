<div dir="rtl">

# البنية المعمارية للمشروع

## 1. التقنيات المستخدمة

| المجال | الاختيار | السبب |
| --- | --- | --- |
| البناء وخادم التطوير | **Vite 7** | HMR سريع، تقسيم الكود، ملفات env |
| الواجهة | **React 19** (JavaScript) | |
| التوجيه | **React Router 7** (Data Router + lazy routes) | تحميل كل صفحة عند الحاجة، و`handle` لتحديد صلاحية كل مسار |
| بيانات الخادم | **TanStack Query 5** | تخزين مؤقت، تحديث في الخلفية، إعادة الجلب بعد التعديل، polling |
| حالة الواجهة | **Context API** (المصادقة والتفضيلات) + **Redux Toolkit** (سلة نقطة البيع) | Context للقيم العامة البسيطة، وRedux للسلة المعقدة المحفوظة |
| النماذج | **React Hook Form + Zod** | أداء عالٍ، تحقق بالـ schema، وربط أخطاء الخادم بالحقول |
| الرسوم البيانية | **Recharts 3** | رسوم تعريفية مع دعم الاتجاه من اليمين لليسار |
| التنسيق | **Tailwind CSS 4** + Design tokens | خصائص منطقية تدعم RTL، ووضع فاتح وداكن |
| تعدد اللغات | **i18next / react-i18next** | العربية (RTL - افتراضي) والإنجليزية (LTR) |
| HTTP | **Axios** | Interceptors للتوكن والأخطاء و401 |
| باك إند وهمي | **MSW 2** + ملفات JSON | طبقة شبكة واقعية لحين تجهيز الباك إند الحقيقي |
| أيقونات وتنبيهات | lucide-react / sonner | |

## 2. هيكل المجلدات

</div>

```
├── public/                     ملفات ثابتة + mockServiceWorker.js (MSW)
├── scripts/generate-seed.mjs   يولّد src/mocks/data/*.json
├── docs/                       التوثيق (ar / en)
└── src/
    ├── main.jsx                يشغّل MSW (إذا كان مفعلاً) ثم يعرض <App/>
    ├── App.jsx                 Providers: Query → Redux → Preferences → Auth → Router
    ├── app/                    router.jsx, queryClient.js, store.js
    ├── api/                    endpoints.js, client.js, services.js, queryKeys.js
    ├── config/                 env.js, permissions.js (RBAC), navigation.js (القائمة الجانبية)
    ├── contexts/               AuthContext.jsx, PreferencesContext.jsx
    ├── hooks/                  useListParams, createCrudHooks, useLookups, useDocumentTitle
    ├── lib/                    format (المبالغ/التواريخ), invoice-math, errors, storage, utils
    ├── i18n/ + locales/        إعداد i18next + ملفات JSON عربي/إنجليزي لكل namespace
    ├── styles/index.css        Tailwind + design tokens (فاتح/داكن) + قواعد الطباعة
    ├── components/
    │   ├── ui/                 نظام التصميم: Button, Input, DataTable, Modal, StatCard ...
    │   ├── layout/             AppLayout, Sidebar, Topbar, NotificationsMenu, Logo
    │   ├── auth/guards.jsx     ProtectedRoute, GuestRoute, PermissionGate, Can, HomeRedirect
    │   ├── charts/             مكونات الرسوم البيانية
    │   └── common/             ProductThumb, PlaceholderPage
    ├── features/               مجلد لكل وحدة عمل (صفحات + hooks + مكونات)
    │   ├── auth/ dashboard/ inventory/ sales/ purchases/ partners/ finance/
    │   ├── hr/ reports/ notifications/ settings/ pos/ errors/
    └── mocks/                  MSW: db.js, utils.js, serializers.js, handlers/, data/*.json
```

<div dir="rtl">

**التنظيم حسب الميزة (Feature-first):** كل ما تحتاجه الوحدة (الصفحات، الـ hooks، المكونات الفرعية، Redux slice) موجود داخل `src/features/<module>`، والمكونات المشتركة في `components/` و`hooks/` و`lib/`.

## 3. مسار البيانات

</div>

```mermaid
flowchart LR
  Page[Page component] -->|useQuery / useMutation| Hooks[feature hooks.js]
  Hooks --> Services[api/services.js]
  Services --> Client[api/client.js axios]
  Client -->|mock on| MSW[mocks/handlers] --> DB[(JSON + localStorage)]
  Client -->|mock off| API[(Real REST API)]
  Hooks -.invalidate.-> Cache[(TanStack Query cache)]
```

<div dir="rtl">

- **القراءة:** الصفحة تستدعي hook مثل `productHooks.useList(params)`، والـ hook يستدعي الـ service، والنتيجة تُخزن بمفتاح مثل `['products','list',params]`.
- **الكتابة:** الـ mutations تستدعي الـ service ثم تُبطل (invalidate) المفاتيح المرتبطة. عمليات المال والمخزون تُبطل `TRANSACTION_KEYS` حتى تتحدث الأرصدة ولوحة التحكم والتقارير في كل مكان.
- **حالة القوائم في الرابط:** الـ hook `useListParams` يحفظ الصفحة والبحث والترتيب والفلاتر في الـ URL - فيمكن مشاركة صفحة مفلترة وتبقى بعد إعادة التحميل.
- **الأخطاء:** الـ interceptor يحوّل أي فشل إلى `ApiError { status, code, message, errors }`. `MutationCache.onError` يعرض تنبيهاً مترجماً، والنماذج تستخدم `applyServerErrors` لإظهار أخطاء الحقول.

## 4. إدارة الحالة - ماذا نضع وأين

| نوع الحالة | الأداة | أمثلة |
| --- | --- | --- |
| بيانات الخادم | TanStack Query | المنتجات، الفواتير، التقارير، الإشعارات (تحديث كل 30 ثانية) |
| الجلسة | `AuthContext` | المستخدم، الصلاحيات، `login`، `logout`، `can()` |
| تفضيلات الواجهة | `PreferencesContext` | اللغة والاتجاه، المظهر، طي القائمة (localStorage) |
| سلة نقطة البيع | Redux Toolkit `posSlice` | الأصناف، العميل، الخصومات، الطلبات المعلقة (محفوظة في localStorage) |
| النماذج | React Hook Form | كل نماذج الإضافة والتعديل |
| فلاتر القوائم | الـ URL | `?status=low&categoryId=3&page=2` |

## 5. التوجيه والحماية

الملف `src/app/router.jsx` يعرّف كل المسارات مع التحميل الكسول (lazy):

</div>

```js
{ path: 'inventory', handle: { permission: P.PRODUCTS_VIEW }, children: [
  { path: 'products/new', handle: { permission: P.PRODUCTS_CREATE }, lazy: page(() => import('@/features/inventory/ProductFormPage')) },
]}
```

<div dir="rtl">

- `ProtectedRoute` ← يحوّل غير المسجلين إلى `/login` ثم يرجعهم لنفس الصفحة بعد الدخول.
- `PermissionGate` (داخل `AppLayout`) يتحقق من `handle.permission` في **كل المسارات المطابقة** ويعرض صفحة 403 إذا كانت صلاحية ناقصة.
- `HomeRedirect` يوجّه كل دور لأول صفحة مسموحة له (الكاشير يدخل مباشرة على نقطة البيع).
- المسار `/pos` خارج `AppLayout` (ملء الشاشة) لكنه يستخدم نفس الحماية.

## 6. نظام التصميم

- الـ tokens في `src/styles/index.css`: `bg-app`، `bg-surface`، `bg-surface-2/3`، `text-fg`، `text-muted`، `border-line` (يُعاد تعريفها تحت `.dark`) + ألوان `brand-*` و`navy-*`.
- المكونات في `src/components/ui` (الاستيراد من `@/components/ui`). الصفحات لا تنسّق الحقول والجداول يدوياً بل تركّب `FormField` و`Input` و`Select` و`Combobox` و`DataTable` و`Modal` و`StatCard` و`StatusBadge` و`Money` ...
- RTL: نستخدم فقط الخصائص المنطقية (`ms-*`، `pe-*`، `start-*`، `text-start`، `border-s`)، والأيقونات الاتجاهية تأخذ `rtl:rotate-180`.
- الطباعة: ضع المستند داخل `.print-area` واستدعِ `window.print()` - وسيتم إخفاء أي شيء آخر (الفواتير، الإيصالات، كشوف الحساب، التقارير).

## 7. ملاحظات الأداء

- كل صفحة في ملف مستقل (lazy routes)، والمكتبات مقسمة (`react`، `query`، `charts`، `forms`، `i18n`).
- ملف الـ mock (MSW + JSON) لا يُحمّل إلا عندما يكون `VITE_USE_MOCK_API=true`.
- القوائم تستخدم `placeholderData: keepPreviousData` حتى لا تومض عند التنقل بين الصفحات أو الفلترة.
- نقطة البيع تحمّل كتالوج المنتجات مرة واحدة لكل مخزن وتبحث محلياً لنتائج فورية.

</div>
