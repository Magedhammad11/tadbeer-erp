<div dir="rtl">

# تسجيل الدخول والتحكم في الصلاحيات (RBAC)

## 1. خطوات تسجيل الدخول

1. صفحة `LoginPage` تتحقق من البيانات (Zod) ثم تستدعي `useAuth().login({ email, password })`.
2. الطلب `POST /auth/login` يرجع `{ token, user, permissions }`، ويُحفظ التوكن في `localStorage` (`tadbeer.token`).
3. كل طلب يرسل `Authorization: Bearer <token>` (`src/api/client.js`).
4. عند إعادة تحميل الصفحة يستدعي `AuthProvider` الطلب `GET /auth/me` لاستعادة الجلسة.
5. أي استجابة `401` تطلق الحدث `auth:unauthorized` ← يتم تسجيل الخروج مع رسالة "انتهت الجلسة".

> توكنات الـ mock ليست JWT حقيقية. الباك إند الحقيقي يجب أن يصدر JWT موقّعة (أو session cookies) بصلاحية زمنية.

## 2. الصلاحيات

كل المفاتيح معرّفة مرة واحدة في `src/config/permissions.js` ويستخدمها **كل من** الواجهة والـ API:

| المجموعة | الصلاحيات |
| --- | --- |
| لوحة التحكم | `dashboard.view` |
| المخزون | `products.view`، `products.create`، `products.update`، `products.delete`، `inventory.adjust`، `warehouses.manage` |
| المبيعات | `sales.view`، `sales.create`، `sales.cancel`، `pos.access` |
| المشتريات | `purchases.view`، `purchases.create`، `purchases.receive` |
| العملاء والموردين | `customers.view`، `customers.manage`، `suppliers.view`، `suppliers.manage` |
| المالية | `payments.view`، `payments.create` |
| التقارير | `reports.view` |
| الموظفين والصلاحيات | `employees.view`، `employees.manage`، `users.manage`، `roles.manage` |
| الإعدادات | `settings.manage` |

القيمة `'*'` تعني كل الصلاحيات (مدير النظام).

## 3. الأدوار الافتراضية (البيانات التجريبية)

| الدور | الحساب التجريبي | الصلاحيات |
| --- | --- | --- |
| مدير النظام | `admin@tadbeer.test` / `admin123` | كل شيء (`*`) |
| مدير عام | `manager@tadbeer.test` / `manager123` | كل شيء عدا المستخدمين والأدوار والإعدادات |
| محاسب | `accountant@tadbeer.test` / `account123` | لوحة التحكم، الفواتير والمدفوعات، التقارير، وعرض المبيعات والمشتريات والعملاء |
| كاشير | `cashier@tadbeer.test` / `cashier123` | نقطة البيع، عرض المبيعات، إدارة العملاء |
| أمين مخزن | `store@tadbeer.test` / `store123` | المنتجات، تسوية المخزون، المخازن، استلام المشتريات |
| موارد بشرية | `hr@tadbeer.test` / `hr123` | الموظفين |

يمكن تعديل الأدوار وصلاحياتها من **الموظفين والصلاحيات ← الأدوار والصلاحيات** (مصفوفة صلاحيات). أدوار النظام للقراءة فقط.

## 4. تطبيق الصلاحيات في الواجهة

</div>

```jsx
// 1) المسارات - src/app/router.jsx
{ path: 'hr/users', handle: { permission: P.USERS_MANAGE }, lazy: ... }

// 2) القائمة الجانبية - src/config/navigation.js (تختفي العناصر تلقائياً)
{ key: 'users', path: '/hr/users', icon: UserCog, permission: P.USERS_MANAGE }

// 3) الأزرار والأقسام
const { can } = useAuth();
{can(P.PRODUCTS_CREATE) && <LinkButton to="/inventory/products/new">إضافة</LinkButton>}

<Can permission={P.PAYMENTS_CREATE}><RecordPaymentButton /></Can>
```

<div dir="rtl">

قائمة صلاحيات تعني *أي واحدة منها*: `can([P.SALES_VIEW, P.POS_ACCESS])`.

## 5. تطبيق الصلاحيات على الخادم

الواجهة تخفي العناصر فقط - **يجب أن يتحقق الـ API من كل طلب**. الـ mock يفعل ذلك عبر
`route(permission, resolver)` في `src/mocks/utils.js`؛ راجع عمود الصلاحية في [api.md](api.md).
قواعد العمل أيضاً تُطبق على الخادم (مثلاً: لا يمكنك تعطيل حسابك، ولا حذف دور مرتبط بمستخدمين، ولا إلغاء فاتورة عليها مدفوعات).

## 6. إضافة صلاحية جديدة

1. أضف المفتاح إلى `PERMISSIONS` وإلى مجموعة في `PERMISSION_GROUPS` (`src/config/permissions.js`).
2. أضف اسمها في `src/locales/{ar,en}/hr.json` ← `permissions.<المفتاح مع استبدال . بـ _>`.
3. استخدمها في `handle` الخاص بالمسار، أو عنصر القائمة، أو `can()`.
4. تحقق منها في الـ endpoint على الباك إند.
5. امنحها للأدوار من شاشة الأدوار (أو من `roles.json` / سكربت الـ seed).

</div>
