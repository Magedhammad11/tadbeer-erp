# Tadbeer ERP · تدبير

**English** | [العربية](#العربية)

A professional, bilingual (Arabic RTL / English LTR) ERP web application for managing a trading company:
dashboard & analytics, inventory, sales, purchases, customers & suppliers, invoices & payments, reports,
employees & permissions, notifications - and a fast, keyboard-friendly **Point of Sale**.

Built with React 19, Vite, React Router, TanStack Query, Context API + Redux Toolkit, React Hook Form + Zod,
Recharts and Tailwind CSS. A complete mock REST API (MSW + JSON files) lets the app run with realistic data
before the real backend exists - switching to a real backend means changing **only the endpoints / `.env`**.

**Live demo:** https://magedhammad11.github.io/tadbeer-erp/ - runs entirely in the browser on the mock API;
pick any demo account on the login page.

| Dashboard | Point of Sale |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Point of Sale](docs/screenshots/pos.jpg) |
| **Sales invoices** | **Reports** |
| ![Sales invoices](docs/screenshots/sales-invoices.jpg) | ![Reports](docs/screenshots/reports.jpg) |

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173 and sign in with a demo account (click one on the login page):

| Role | Email | Password |
| --- | --- | --- |
| System admin | admin@tadbeer.test | admin123 |
| General manager | manager@tadbeer.test | manager123 |
| Accountant | accountant@tadbeer.test | account123 |
| Cashier (opens the POS) | cashier@tadbeer.test | cashier123 |
| Storekeeper | store@tadbeer.test | store123 |
| HR officer | hr@tadbeer.test | hr123 |

## Documentation

| | English | العربية |
| --- | --- | --- |
| Overview & getting started | [docs/en/README.md](docs/en/README.md) | [docs/ar/README.md](docs/ar/README.md) |
| Modules & POS user guide | [docs/en/modules.md](docs/en/modules.md) | [docs/ar/modules.md](docs/ar/modules.md) |
| Architecture | [docs/en/architecture.md](docs/en/architecture.md) | [docs/ar/architecture.md](docs/ar/architecture.md) |
| API reference & connecting a database | [docs/en/api.md](docs/en/api.md) | [docs/ar/api.md](docs/ar/api.md) |
| Authentication & permissions (RBAC) | [docs/en/rbac.md](docs/en/rbac.md) | [docs/ar/rbac.md](docs/ar/rbac.md) |
| Development guide & learning map | [docs/en/development.md](docs/en/development.md) | [docs/ar/development.md](docs/ar/development.md) |

---

<div dir="rtl">

## العربية

**تدبير ERP** نظام احترافي لإدارة الشركات يعمل بالعربية (من اليمين لليسار) والإنجليزية:
لوحة تحكم وإحصائيات، المخزون، المبيعات، المشتريات، العملاء والموردين، الفواتير والمدفوعات، التقارير،
الموظفين والصلاحيات، الإشعارات - بالإضافة إلى **نقطة بيع (POS)** سريعة تدعم الباركود واختصارات لوحة المفاتيح.

مبني بـ React 19 وVite وReact Router وTanStack Query وContext API مع Redux Toolkit وReact Hook Form مع Zod
وRecharts وTailwind CSS. يحتوي على REST API وهمي كامل (MSW + ملفات JSON) ليعمل النظام ببيانات واقعية
قبل تجهيز الباك إند - وعند ربط قاعدة بيانات حقيقية يكون التعديل **فقط في الـ endpoints وملف `.env`**.

### التشغيل السريع

</div>

```bash
npm install
npm run dev
```

<div dir="rtl">

افتح http://localhost:5173 وسجّل الدخول بأحد الحسابات التجريبية الموضحة في الجدول بالأعلى (أو اضغط على الحساب في صفحة الدخول).

### التوثيق

كل ملفات التوثيق متوفرة باللغتين في مجلد `docs/` - راجع الجدول بالأعلى، وابدأ من [docs/ar/README.md](docs/ar/README.md).

</div>

---

## License

(c) 2026 Maged Magdi Hammad. All rights reserved. The code is published for viewing and evaluation only - see [LICENSE](LICENSE).

