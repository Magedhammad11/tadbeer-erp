<div dir="rtl">

# مرجع الـ API وربط الباك إند

الواجهة تتعامل مع REST API. أثناء التطوير يتم **محاكاة الـ API داخل المتصفح** باستخدام
[MSW (Mock Service Worker)](https://mswjs.io) مع ملفات JSON كقاعدة بيانات مؤقتة. عند تجهيز باك إند حقيقي يكفي أن
ينفّذ نفس الـ endpoints - **ولن يتغير أي كود في React**.

</div>

```
React page ──> TanStack Query hook ──> src/api/services.js ──> src/api/client.js (axios)
                                                                  │
                                       VITE_USE_MOCK_API=true  ───┼──> MSW handlers (src/mocks) ──> JSON data (src/mocks/data)
                                       VITE_USE_MOCK_API=false ───┴──> Real backend (VITE_API_BASE_URL) ──> Database
```

<div dir="rtl">

## 1. أماكن الملفات

| الملف | الدور |
| --- | --- |
| `src/api/endpoints.js` | **كل مسارات الـ API** في مكان واحد - هو الملف الوحيد الذي تعدّله لتغيير الروابط. يستخدمه كل من الـ services والـ mock. |
| `src/api/client.js` | نسخة axios: الـ base URL، إضافة `Authorization: Bearer`، توحيد شكل الأخطاء، تسجيل الخروج التلقائي عند 401. |
| `src/api/services.js` | كائن service لكل مورد (`productsService.list(params)` ...). المكونات لا تستدعي axios مباشرة أبداً. |
| `src/api/queryKeys.js` | مفاتيح TanStack Query + `TRANSACTION_KEYS` (ما يجب تحديثه بعد أي بيع/شراء/دفعة). |
| `src/mocks/data/*.json` | قاعدة البيانات المؤقتة - ملف JSON لكل جدول. |
| `src/mocks/db.js` | يحمّل ملفات JSON ويحفظ التعديلات في `localStorage` (`tadbeer.mockdb.v1`). |
| `src/mocks/handlers/*.js` | الـ endpoints الوهمية بنفس قواعد العمل المطلوبة من الباك إند الحقيقي. |
| `src/mocks/serializers.js` | شكل الاستجابات (الحقول المحسوبة مثل `status` و`remaining` و`totalStock`). |
| `scripts/generate-seed.mjs` | يعيد توليد بيانات JSON (`npm run seed`). |

## 2. ربط باك إند وقاعدة بيانات حقيقية

1. ابنِ الـ API بنفس المسارات وأشكال JSON الموضحة بالأسفل (بأي تقنية: Node/Express أو NestJS أو Laravel أو ASP.NET أو Django ...).
   إذا كانت مساراتك مختلفة عدّل **فقط** الملف `src/api/endpoints.js`.
2. عدّل ملف `.env`:

</div>

```env
VITE_API_BASE_URL=https://api.your-company.com/api
VITE_USE_MOCK_API=false
```

<div dir="rtl">

3. إذا اختلف شكل استجابة معينة (مثلاً الـ API يرجع `items` بدلاً من `data`) عدّلها في `src/api/services.js` - مكان واحد للتطبيق كله.
4. يجب أن يرجع endpoint تسجيل الدخول `token` و`user` و`permissions`، ويجب أن يطبّق الخادم نفس مفاتيح الصلاحيات (راجع [rbac.md](rbac.md)).
5. تنظيف اختياري بعد تشغيل الباك إند: احذف `src/mocks` و`public/mockServiceWorker.js` وحزمة `msw` وسكربت `seed`.

**مشكلة CORS أثناء التطوير:** فعّل CORS في الـ API أو استخدم الـ proxy في Vite (مع إبقاء `VITE_API_BASE_URL=/api`):

</div>

```js
// vite.config.js
server: { proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } } }
```

<div dir="rtl">

## 3. الاتفاقيات (Conventions)

| الموضوع | الاتفاقية |
| --- | --- |
| المصادقة | `Authorization: Bearer <token>` مع كل طلب عدا تسجيل الدخول. أي `401` يسجّل خروج المستخدم. |
| القوائم | `GET /resource?page=1&pageSize=10&search=&sort=field&order=asc\|desc&<filters>` ← `{ data: [...], meta: { page, pageSize, total, totalPages } }`. القيمة `pageSize=all` ترجع كل السجلات (للقوائم المنسدلة). |
| التفاصيل | `GET /resource/:id` ← `{ data: {...} }` |
| الإنشاء | `POST /resource` ← `201 { data: {...} }` |
| التعديل | `PUT /resource/:id` ← `{ data: {...} }` |
| الحذف | `DELETE /resource/:id` ← `{ ok: true }` |
| الأخطاء | `4xx/5xx` ← `{ code, message, errors? }`. الحقل `errors` بصيغة `{ field: rule }` لأخطاء التحقق (`422`) وتظهر أسفل الحقل في النموذج. الـ `code` يُترجم من `src/locales/*/errors.json`. |
| التواريخ | نصوص ISO 8601. فلاتر التاريخ `from` و`to` بصيغة `YYYY-MM-DD` (شاملة). |
| المبالغ | أرقام بخانتين عشريتين. الحسابات من `src/lib/invoice-math.js`: `السطر = الكمية × السعر − الخصم`، `الضريبة = (المجموع − خصم الفاتورة) × النسبة`. |
| الأسماء | السجلات القابلة للترجمة لها `name` (عربي) و`nameEn`. |

## 4. قائمة الـ Endpoints

عمود **الصلاحية** هو مفتاح الصلاحية الذي يتحقق منه الخادم (القائمة تعني *أي واحدة منها*). `auth` تعني أي مستخدم مسجّل دخوله.

### المصادقة
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| POST | `/auth/login` | عام | `{ email, password }` ← `{ data: { token, user, permissions } }` |
| GET | `/auth/me` | auth | `{ data: { user, permissions } }` |
| POST | `/auth/logout` | auth | |
| POST | `/auth/change-password` | auth | `{ currentPassword, newPassword }` |

### لوحة التحكم والتقارير
| Method | المسار | الصلاحية | المعاملات |
| --- | --- | --- | --- |
| GET | `/dashboard/summary` | `dashboard.view` | مؤشرات الأداء، اتجاه 12 شهراً، المبيعات حسب التصنيف، أعلى المنتجات، طرق الدفع، آخر الفواتير، المخزون المنخفض، النشاط |
| GET | `/reports/sales` | `reports.view` | `from, to, groupBy=day\|month, warehouseId, source` |
| GET | `/reports/inventory` | `reports.view` | `warehouseId, categoryId` |
| GET | `/reports/purchases` | `reports.view` | `from, to, groupBy` |
| GET | `/reports/profit-loss` | `reports.view` | `from, to` - الإيرادات بدون الضريبة؛ المصروفات = الرواتب الشهرية محسوبة بنسبة الأيام للأشهر غير الكاملة |
| GET | `/reports/customers` | `reports.view` | `from, to` |

### المخزون
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| GET | `/products` | `products.view`, `pos.access`, `sales.create`, `purchases.create` | فلاتر: `search, categoryId, status=in\|low\|out, active, warehouseId` (يضيف `available`)، `inStock=true` |
| GET | `/products/:id` | نفسها | يتضمن `stock` لكل مخزن، `totalStock`، `stockStatus`، `stockValue` |
| GET | `/products/lookup/:code` | `products.view`, `pos.access` | البحث بالباركود أو SKU (لأجهزة قراءة الباركود) |
| POST | `/products` | `products.create` | `name, nameEn, sku, barcode, categoryId, unit, cost, price, minStock, description, active, openingStock: { [warehouseId]: qty }` |
| PUT | `/products/:id` | `products.update` | نفس الحقول (الكميات تتغير فقط عبر التسويات) |
| DELETE | `/products/:id` | `products.delete` | `PRODUCT_IN_USE` إذا كان مستخدماً في فواتير |
| GET/POST | `/categories` | auth / `products.create` | |
| PUT/DELETE | `/categories/:id` | `products.update` / `products.delete` | `CATEGORY_IN_USE` |
| GET/POST | `/warehouses` | auth / `warehouses.manage` | |
| PUT/DELETE | `/warehouses/:id` | `warehouses.manage` | `WAREHOUSE_NOT_EMPTY`، `WAREHOUSE_IS_DEFAULT` |
| GET | `/stock-movements` | `products.view` | `productId, warehouseId, type, from, to, search` |
| POST | `/stock-movements/adjust` | `inventory.adjust` | `{ productId, warehouseId, qty (+/-), note }` |
| POST | `/stock-movements/transfer` | `inventory.adjust` | `{ productId, fromWarehouseId, toWarehouseId, qty, note }` |

### المبيعات ونقطة البيع
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| GET | `/sales-invoices` | `sales.view` | `search, status=paid\|partial\|unpaid\|overdue\|cancelled, source=pos\|backoffice, customerId, createdBy, from, to` |
| GET | `/sales-invoices/:id` | `sales.view`, `pos.access` | يتضمن `items` و`payments` و`warehouse` |
| POST | `/sales-invoices` | `sales.create` | `{ customerId, warehouseId, date, dueDate, items: [{ productId, qty, price, discount }], discount, notes, payment?: { amount, method, reference } }` |
| POST | `/sales-invoices/:id/cancel` | `sales.cancel` | `{ reason }` - يرجع الكميات للمخزن، ويُرفض إذا كان على الفاتورة مدفوعات |
| POST | `/pos/checkout` | `pos.access` | `{ customerId?, warehouseId, items[], discount, payments: [{ method, amount, reference }], notes }` ← `{ data: invoice, change, tendered }` |

**قواعد البيع على الخادم (للمسارين):** التحقق من رصيد كل صنف في المخزن (`INSUFFICIENT_STOCK` مع `errors.shortages`)، حفظ نسخة من اسم المنتج وتكلفته على السطر،
حساب الإجماليات بنسبة ضريبة الشركة، خصم الكميات من المخزن، تسجيل حركات المخزون، تسجيل المدفوعات (مع خصم الباقي من النقدي)،
إنشاء إشعار `low_stock` عندما يصل صنف للحد الأدنى، وتسجيل النشاط. العميل النقدي يجب أن يدفع كامل المبلغ (`WALKIN_MUST_PAY_FULL`).

### المشتريات
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| GET | `/purchase-orders` | `purchases.view` | `search, status=draft\|ordered\|received\|cancelled, paymentStatus, supplierId, from, to` |
| GET | `/purchase-orders/:id` | `purchases.view` | |
| POST | `/purchase-orders` | `purchases.create` | `{ supplierId, warehouseId, date, expectedDate, items: [{ productId, qty, price, discount }], discount, notes, status: draft\|ordered }` |
| PUT | `/purchase-orders/:id` | `purchases.create` | فقط في حالة `draft` أو `ordered` (`ORDER_LOCKED`) |
| POST | `/purchase-orders/:id/receive` | `purchases.receive` | يضيف الكميات للمخزن، يحدّث تكلفة المنتج، ويرسل إشعاراً |
| POST | `/purchase-orders/:id/cancel` | `purchases.create` | |

### العملاء والموردين
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| GET | `/customers` | `customers.view`, `pos.access`, `sales.create`, `payments.view` | `search, type, city, active, withBalance=true`؛ كل سجل يتضمن `totalSales, balance, invoicesCount, lastInvoiceAt, hasTransactions` (true = لا يمكن حذفه) |
| POST | `/customers` | `customers.manage`, `pos.access` | |
| PUT/DELETE | `/customers/:id` | `customers.manage` | `PARTNER_HAS_TRANSACTIONS`، `WALKIN_PROTECTED` |
| GET | `/customers/:id/statement` | `customers.view`, `payments.view` | كشف حساب: `{ entries: [{ date, kind: invoice\|payment, reference, refId, debit, credit, balance }], totals }` |
| GET | `/suppliers` | `suppliers.view`, `purchases.create`, `payments.view` | كل سجل يتضمن `totalPurchases, balance, ordersCount, lastOrderAt` |
| POST/PUT/DELETE | `/suppliers[/:id]` | `suppliers.manage` | |
| GET | `/suppliers/:id/statement` | `suppliers.view`, `payments.view` | |

### الفواتير والمدفوعات
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| GET | `/invoices` | `payments.view` | فواتير المبيعات + أوامر الشراء المستلمة في قائمة واحدة؛ `type=sale\|purchase, status, search, from, to`؛ `meta.summary = { receivable, payable, overdueCount }` |
| GET | `/payments` | `payments.view` | `type=receipt\|disbursement, method, partyType, partyId, from, to, search`؛ `meta.summary = { received, paid }` |
| GET | `/payments/:id` | `payments.view` | |
| POST | `/payments` | `payments.create` | `{ invoiceType: sale\|purchase, invoiceId, amount, method, date, reference, notes }` - `AMOUNT_EXCEEDS_BALANCE` |

### الموظفين والصلاحيات
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| GET | `/employees` | `employees.view`, `users.manage` | `search, department, status` |
| POST/PUT/DELETE | `/employees[/:id]` | `employees.manage` | `EMPLOYEE_HAS_USER` |
| GET/POST/PUT/DELETE | `/users[/:id]` | `users.manage` | كلمة المرور 6 أحرف على الأقل؛ لا يمكن حذف أو تعطيل حسابك |
| GET | `/roles` | `roles.manage`, `users.manage` | كل دور يتضمن `usersCount` |
| POST/PUT/DELETE | `/roles[/:id]` | `roles.manage` | `{ key, name, nameEn, description, permissions: [] }`؛ أدوار النظام للقراءة فقط |

### الإشعارات والنشاط والإعدادات
| Method | المسار | الصلاحية | ملاحظات |
| --- | --- | --- | --- |
| GET | `/notifications` | auth | `unread=true, type`؛ يرجع فقط الإشعارات المسموح للمستخدم برؤيتها حسب `permission` |
| GET | `/notifications/unread-count` | auth | `{ data: { count } }` (يتم استدعاؤه كل 30 ثانية) |
| POST | `/notifications/:id/read` | auth | |
| POST | `/notifications/read-all` | auth | |
| GET | `/activities` | `dashboard.view` | `limit, entity` |
| GET | `/settings` | auth | بيانات الشركة، `currency`، `taxRate`، بادئات الترقيم، `defaultWarehouseId`، `lowStockAlerts`، تذييل الإيصال |
| PUT | `/settings` | `settings.manage` | |
| POST | `/system/reset` | `settings.manage` | **في الـ mock فقط** - يعيد بيانات JSON الأصلية |

## 5. أكواد الأخطاء

| الكود | HTTP | المعنى |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | توكن غير موجود أو غير صالح |
| `INVALID_CREDENTIALS` | 401 | بريد أو كلمة مرور خاطئة |
| `ACCOUNT_DISABLED` | 403 | المستخدم معطّل |
| `FORBIDDEN` | 403 | لا يملك الصلاحية |
| `NOT_FOUND` | 404 | |
| `VALIDATION_ERROR` | 422 | التفاصيل في `errors: { field: rule }` - القواعد: `required, unique, email, min, invalid, incorrect, self_lockout, same_warehouse, not_zero, system_role, range` |
| `INSUFFICIENT_STOCK` | 400 | `errors.shortages: [{ productId, name, available, requested }]` |
| `WALKIN_MUST_PAY_FULL`، `OVERPAYMENT` | 400 | قواعد الدفع في نقطة البيع |
| `INVOICE_HAS_PAYMENTS`، `ALREADY_CANCELLED`، `INVOICE_CANCELLED` | 400 | قواعد حالة الفاتورة |
| `ORDER_LOCKED`، `ORDER_NOT_RECEIVED` | 400 | قواعد حالة أمر الشراء |
| `AMOUNT_EXCEEDS_BALANCE` | 400 | الدفعة أكبر من الرصيد المتبقي |
| `PRODUCT_IN_USE`، `CATEGORY_IN_USE`، `WAREHOUSE_NOT_EMPTY`، `WAREHOUSE_IS_DEFAULT`، `PARTNER_HAS_TRANSACTIONS`، `WALKIN_PROTECTED`، `EMPLOYEE_HAS_USER`، `CANNOT_DELETE_SELF`، `ROLE_IS_SYSTEM`، `ROLE_IN_USE` | 400 | حماية من الحذف |

## 6. قاعدة بيانات JSON المؤقتة

- الجداول: `categories, warehouses, products, customers, suppliers, employees, roles, users, salesInvoices, purchaseOrders, payments, stockMovements, notifications, activities, settings, meta`.
- الأمر `npm run seed` يولّد بيانات واقعية لآخر 12 شهراً مؤرخة بالنسبة لتاريخ اليوم (نفس النتيجة في كل مرة).
- التعديلات التي تتم من داخل التطبيق تُحفظ في المتصفح (`localStorage` بمفتاح `tadbeer.mockdb.v1`). من **الإعدادات ← إعادة تعيين البيانات التجريبية** ترجع البيانات الأصلية.
- إذا عدّلت ملف JSON يدوياً غيّر قيمة `generatedAt` في `meta.json` (أو شغّل `npm run seed`) حتى يتجاهل المتصفح نسخته المحفوظة.
- رصيد المنتج يُخزن لكل مخزن: `"stock": { "1": 120, "2": 40, "3": 0 }`.
- حقل `status` في الفاتورة يخزن فقط `cancelled`؛ أما `paid / partial / unpaid / overdue` فتُحسب من `total` و`paid` و`dueDate` (راجع `src/mocks/serializers.js`). في قاعدة البيانات الحقيقية يمكن حسابها بنفس الطريقة (View أو Computed column).

</div>
