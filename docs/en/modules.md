# Modules - user guide

> The screens adapt to the signed-in user's permissions: pages, menu items and buttons the role cannot use are hidden, and the server rejects the request anyway (see [rbac.md](rbac.md)).

## 1. Sign-in, layout & preferences

- **Login** (`/login`): email + password with validation. The demo panel fills any of the six demo accounts.
- **Sidebar**: grouped navigation (Main, Operations, Finance, Management), collapsible on desktop, a drawer on mobile.
- **Top bar**: quick page search (`Ctrl + K`), **New** menu (invoice, purchase order, product, customer, payment), **Open POS**, language switch (العربية / English), light/dark theme, notifications bell, user menu (profile, settings, sign out).
- **Profile** (`/profile`): account details, the permissions of your role, change password.
- After sign-in each user lands on the first page their role allows (the cashier goes straight to the POS).

## 2. Dashboard (`/dashboard`)

KPI cards for the last 30 days compared with the previous 30 days (revenue, gross profit, orders, average order value), receivables with the number of overdue invoices, inventory value, low-stock count and today's sales; a 12-month revenue vs. profit chart, sales by category, top products, payment methods, latest invoices, low-stock items and the activity feed.

## 3. Point of Sale (`/pos`)

A full-screen, touch- and keyboard-friendly cashier screen.

| Area | What you can do |
| --- | --- |
| Header | choose the selling **warehouse**, see the time and **today's sales** of the cashier, reprint the **last receipt**, full screen, language, theme, sign out |
| Search / scanner | type a name, SKU or barcode; press **Enter** to add an exact barcode/SKU match. USB/Bluetooth barcode scanners work out of the box (they type the code + Enter) |
| Categories | filter the grid by category (with product counts) |
| Product cards | price, available stock in the selected warehouse, low/out-of-stock badges, quantity already in the cart. Out-of-stock items cannot be added and the cart never exceeds the available stock |
| Cart | customer selector (walk-in by default) + **quick add customer**, quantity stepper, per-line discount, order discount (amount or %), order note, live subtotal / VAT / total |
| Hold orders | park the current order and serve the next customer; resume or delete held orders later |
| Payment | **Cash** (amount received, quick amounts, numeric keypad, change due), **Card**, **Wallet**, or **Split** across several methods. Registered customers can pay part and leave the rest on account; walk-in customers must pay in full |
| Receipt | success screen with the change due and an 80 mm receipt (company, tax number, items, VAT, payments, change, footer) - **Print** or **New sale** (Enter) |

Shortcuts: **F2** search · **F4** customer · **F8** hold · **F9** pay · **Enter** confirm payment / start a new sale · **Esc** close dialogs.

What happens on checkout: one request (`POST /pos/checkout`) creates the sales invoice, records the payments, deducts stock from the selected warehouse, writes the stock movements, raises low-stock notifications and updates the dashboard, reports and balances. The cart is stored in Redux and saved in the browser, so refreshing the page never loses a sale in progress.

## 4. Inventory

- **Products** (`/inventory/products`): search (name / SKU / barcode), filter by category, warehouse and stock status (in stock / low / out), sorting, paging, CSV export, row actions (view, edit, adjust stock, delete).
- **Product form**: Arabic & English names, SKU, barcode (with generator), category, unit, cost & selling price with live **margin**, minimum stock, active switch, opening stock per warehouse (new products only).
- **Product details**: KPIs (total stock, stock value, retail value, margin), stock by warehouse, latest movements.
- **Categories**: colour + icon cards with product counts.
- **Warehouses**: cards with items in stock, units and stock value share; manager, city, phone.
- **Stock movements**: the full log (sales, purchases, adjustments, transfers, cancellations, opening balances) with filters; **Adjust stock** (increase/decrease with reason, preview of the new balance) and **Transfer** between warehouses.
- Low-stock alerts are created automatically when a product's total stock reaches its minimum.

## 5. Sales (`/sales/invoices`)

- List with search, status (paid, partially paid, unpaid, overdue, cancelled), source (POS / back office), date range and export.
- **New invoice**: customer, warehouse, dates, line items (product search with available stock, quantity, price, line discount), invoice discount, VAT, live totals and an optional first payment. Stock is validated per line.
- **Invoice details**: printable invoice, payment history, **Record payment**, **Cancel** (only without payments - returns the stock).

## 6. Purchases (`/purchases/orders`)

- List with status (draft, ordered, received, cancelled), payment status, supplier and dates.
- **Purchase order form**: supplier, destination warehouse, expected date, items with unit cost; save as draft or place the order.
- **Receive**: adds the quantities to the warehouse, updates the product cost and notifies the team. Received orders become supplier bills that can be paid from the order or from Invoices & payments.

## 7. Customers & suppliers (`/partners/...`)

- Lists with balances, totals, filters (type, city, with balance) and quick create (`New → Customer`).
- Details page: KPIs (total sales/purchases, balance, credit limit usage), contact information and tabs for the **account statement** (debit / credit / running balance, printable), invoices or purchase orders, and payments.
- Records with transactions cannot be deleted (deactivate them instead); the walk-in customer is protected.

## 8. Invoices & payments (`/finance/...`)

- **All invoices**: sales invoices and received purchase orders together, with receivables, payables and overdue counts, and a **Record payment** action on open invoices.
- **Payments**: customer receipts and supplier payments with totals, filters and a printable payment voucher. **Record payment** lets you pick any open invoice, the amount (defaults to the remaining balance), method, date and reference.

## 9. Reports (`/reports`)

| Tab | Content |
| --- | --- |
| Sales | revenue, gross profit, invoices, average order, items sold; daily/monthly chart; by category, top products, by cashier, by payment method |
| Inventory | stock value and retail value, low/out of stock; value by category and by warehouse; full stock table |
| Purchases | totals, received/pending, paid/outstanding; chart; by supplier |
| Profit & loss | revenue (excluding VAT), cost of goods sold, gross profit & margin, expenses (payroll, prorated for partial months), net profit & margin, VAT collected; monthly breakdown |
| Customers | top customers by revenue, paid, balance, walk-in share |

Every report has a date range (where relevant), **CSV export** and **Print**.

## 10. Employees & permissions (`/hr/...`)

- **Employees**: HR records (department, position, salary, hire date, status) with payroll summary.
- **Users**: system accounts linked to employees, role, active flag, password. You cannot disable your own account or change your own role.
- **Roles & permissions**: permission matrix per role (grouped by module, select-all per group). System roles are read-only; roles in use cannot be deleted.

## 11. Notifications (`/notifications`)

Low stock, overdue invoices and received purchases. The bell shows the unread count (refreshed every 30 seconds); click a notification to open the related page; mark one or all as read. Each user only sees notifications related to their permissions.

## 12. Settings (`/settings`)

Company information (Arabic/English), currency, VAT rate, invoice/purchase prefixes, default warehouse, low-stock alerts, receipt footer (with live receipt preview), appearance (language, theme) and **Reset demo data** (restores the JSON files - mock mode only).
