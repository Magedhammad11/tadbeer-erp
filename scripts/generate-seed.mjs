/**
 * Generates the temporary JSON "database" used by the mock API.
 *   npm run seed
 * Output: src/mocks/data/*.json  (one file per table/collection)
 *
 * The data is deterministic (seeded random) and dated relative to "today",
 * so dashboards and reports always show the last 12 months.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { PERMISSIONS, ALL_PERMISSIONS } from '../src/config/permissions.js';
import { computeTotals, round2 } from '../src/lib/invoice-math.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../src/mocks/data');
mkdirSync(OUT_DIR, { recursive: true });

// ---------- deterministic random ----------
let seed = 20261119;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const pickWeighted = (pairs) => {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [value, w] of pairs) {
    r -= w;
    if (r <= 0) return value;
  }
  return pairs[pairs.length - 1][0];
};
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const NOW = new Date();
NOW.setSeconds(0, 0);
const DAY = 24 * 60 * 60 * 1000;
const iso = (d) => new Date(d).toISOString();
const daysAgo = (n, hour = randInt(9, 20)) => {
  const d = new Date(NOW.getTime() - n * DAY);
  d.setHours(hour, randInt(0, 59), 0, 0);
  return d > NOW ? new Date(NOW.getTime() - randInt(5, 90) * 60000) : d;
};

// ---------- master data ----------
const categories = [
  { id: 1, code: 'CMP', name: 'أجهزة كمبيوتر', nameEn: 'Computers', color: '#2549eb', icon: 'laptop' },
  { id: 2, code: 'ELC', name: 'إلكترونيات وملحقات', nameEn: 'Electronics & Accessories', color: '#7c3aed', icon: 'headphones' },
  { id: 3, code: 'PRN', name: 'طابعات وأحبار', nameEn: 'Printers & Ink', color: '#0891b2', icon: 'printer' },
  { id: 4, code: 'OFC', name: 'مستلزمات مكتبية', nameEn: 'Office Supplies', color: '#ea580c', icon: 'pen-tool' },
  { id: 5, code: 'FRN', name: 'أثاث مكتبي', nameEn: 'Office Furniture', color: '#65a30d', icon: 'armchair' },
  { id: 6, code: 'NET', name: 'شبكات', nameEn: 'Networking', color: '#0d9488', icon: 'router' },
  { id: 7, code: 'BEV', name: 'مشروبات وضيافة', nameEn: 'Beverages', color: '#dc2626', icon: 'coffee' },
  { id: 8, code: 'CLN', name: 'منظفات', nameEn: 'Cleaning Supplies', color: '#db2777', icon: 'spray-can' },
].map((c) => ({ ...c, description: '', createdAt: iso(daysAgo(400)) }));

const warehouses = [
  { id: 1, code: 'WH-CAI', name: 'المخزن الرئيسي - القاهرة', nameEn: 'Main Warehouse - Cairo', city: 'cairo', address: 'مدينة نصر، المنطقة الصناعية', manager: 'إسلام فتحي', phone: '0225550101', isDefault: true },
  { id: 2, code: 'WH-ALX', name: 'مخزن الإسكندرية', nameEn: 'Alexandria Warehouse', city: 'alexandria', address: 'برج العرب الجديدة', manager: 'طارق يوسف', phone: '0335550202', isDefault: false },
  { id: 3, code: 'WH-MNS', name: 'مخزن فرع المنصورة', nameEn: 'Mansoura Branch Store', city: 'mansoura', address: 'شارع الجمهورية', manager: 'رامي عاطف', phone: '0505550303', isDefault: false },
].map((w) => ({ ...w, active: true, createdAt: iso(daysAgo(420)) }));

// [nameAr, nameEn, categoryId, unit, cost, price]
const productRows = [
  ['لابتوب Dell Latitude 5440', 'Dell Latitude 5440 Laptop', 1, 'pcs', 28500, 33900],
  ['لابتوب HP ProBook 450 G10', 'HP ProBook 450 G10 Laptop', 1, 'pcs', 26800, 31500],
  ['لابتوب Lenovo ThinkPad E14', 'Lenovo ThinkPad E14 Laptop', 1, 'pcs', 24900, 29400],
  ['كمبيوتر مكتبي HP ProDesk 400', 'HP ProDesk 400 Desktop', 1, 'pcs', 21500, 25900],
  ['شاشة Dell مقاس 24 بوصة', 'Dell 24" Monitor', 1, 'pcs', 5200, 6450],
  ['شاشة Samsung مقاس 27 بوصة', 'Samsung 27" Monitor', 1, 'pcs', 7300, 8900],
  ['تابلت iPad مقاس 10.9 بوصة', 'iPad 10.9" Tablet', 1, 'pcs', 17800, 20900],
  ['ماوس لاسلكي Logitech M185', 'Logitech M185 Wireless Mouse', 2, 'pcs', 320, 450],
  ['كيبورد Logitech K120', 'Logitech K120 Keyboard', 2, 'pcs', 290, 420],
  ['طقم كيبورد وماوس لاسلكي', 'Wireless Keyboard & Mouse Combo', 2, 'pcs', 780, 1050],
  ['سماعة رأس Jabra Evolve2 30', 'Jabra Evolve2 30 Headset', 2, 'pcs', 2350, 2950],
  ['كاميرا ويب Logitech C920', 'Logitech C920 Webcam', 2, 'pcs', 2600, 3250],
  ['فلاشة SanDisk سعة 64 جيجا', 'SanDisk 64GB USB Drive', 2, 'pcs', 210, 320],
  ['هارد خارجي WD سعة 1 تيرا', 'WD 1TB External Drive', 2, 'pcs', 2150, 2700],
  ['شاحن لابتوب عالمي', 'Universal Laptop Charger', 2, 'pcs', 540, 790],
  ['كابل HDMI طول 2 متر', 'HDMI Cable 2m', 2, 'pcs', 95, 160],
  ['طابعة HP LaserJet Pro M404', 'HP LaserJet Pro M404 Printer', 3, 'pcs', 9800, 11900],
  ['طابعة Canon PIXMA G3420', 'Canon PIXMA G3420 Printer', 3, 'pcs', 6300, 7600],
  ['حبر HP 59A أسود', 'HP 59A Black Toner', 3, 'pcs', 3150, 3800],
  ['حبر Canon GI-41 أسود', 'Canon GI-41 Black Ink', 3, 'pcs', 260, 380],
  ['ورق تصوير A4 - رزمة', 'A4 Copy Paper - Ream', 3, 'ream', 165, 230],
  ['ورق تصوير A4 - كرتونة 5 رزم', 'A4 Copy Paper - Box of 5', 3, 'box', 790, 1080],
  ['قلم جاف أزرق - علبة 12', 'Blue Ballpoint Pens - 12 Pack', 4, 'box', 48, 85],
  ['دباسة مكتبية', 'Office Stapler', 4, 'pcs', 85, 140],
  ['دبابيس دباسة - علبة', 'Staples - Box', 4, 'box', 18, 35],
  ['ملف بلاستيك A4', 'A4 Plastic Folder', 4, 'pcs', 9, 18],
  ['دفتر ملاحظات A5', 'A5 Notebook', 4, 'pcs', 28, 55],
  ['آلة حاسبة Casio', 'Casio Calculator', 4, 'pcs', 340, 480],
  ['شريط لاصق 2 بوصة', '2" Adhesive Tape', 4, 'roll', 22, 40],
  ['ماركر سبورة - علبة 4', 'Whiteboard Markers - 4 Pack', 4, 'box', 60, 105],
  ['كرسي مكتب طبي', 'Ergonomic Office Chair', 5, 'pcs', 3900, 5250],
  ['مكتب موظف 140 سم', 'Staff Desk 140cm', 5, 'pcs', 4300, 5800],
  ['دولاب ملفات معدني', 'Metal Filing Cabinet', 5, 'pcs', 3600, 4700],
  ['سبورة بيضاء 120×90', 'Whiteboard 120x90', 5, 'pcs', 980, 1350],
  ['راوتر TP-Link Archer C6', 'TP-Link Archer C6 Router', 6, 'pcs', 1450, 1850],
  ['سويتش TP-Link ثمانية منافذ', 'TP-Link 8-Port Switch', 6, 'pcs', 620, 850],
  ['كابل شبكة Cat6 - لفة 305 متر', 'Cat6 Network Cable - 305m Roll', 6, 'roll', 2900, 3650],
  ['أكسس بوينت Ubiquiti U6 Lite', 'Ubiquiti U6 Lite Access Point', 6, 'pcs', 4800, 5900],
  ['مياه معدنية 600 مل - كرتونة', 'Mineral Water 600ml - Carton', 7, 'carton', 85, 120],
  ['قهوة تركي 250 جرام', 'Turkish Coffee 250g', 7, 'pcs', 135, 185],
  ['شاي ليبتون 100 فتلة', 'Lipton Tea - 100 Bags', 7, 'box', 115, 160],
  ['سكر 1 كيلو', 'Sugar 1kg', 7, 'kg', 32, 45],
  ['نسكافيه كلاسيك 200 جرام', 'Nescafe Classic 200g', 7, 'pcs', 260, 340],
  ['مناديل ورقية - عبوة 5', 'Tissues - 5 Pack', 8, 'pack', 55, 85],
  ['منظف أرضيات 3 لتر', 'Floor Cleaner 3L', 8, 'pcs', 95, 140],
  ['معطر جو', 'Air Freshener', 8, 'pcs', 70, 105],
  ['أكياس قمامة كبيرة', 'Large Garbage Bags', 8, 'roll', 45, 70],
  ['صابون سائل لليدين', 'Liquid Hand Soap', 8, 'pcs', 48, 75],
];

function ean13(base12) {
  const digits = base12.split('').map(Number);
  const sum = digits.reduce((s, d, i) => s + d * (i % 2 === 0 ? 1 : 3), 0);
  return base12 + ((10 - (sum % 10)) % 10);
}

const categoryCounters = {};
const lowStockIds = new Set([5, 9, 21, 31, 40, 45]);
const products = productRows.map(([name, nameEn, categoryId, unit, cost, price], i) => {
  const id = i + 1;
  const cat = categories.find((c) => c.id === categoryId);
  categoryCounters[categoryId] = (categoryCounters[categoryId] || 0) + 1;
  const expensive = price >= 2000;
  const minStock = expensive ? randInt(4, 8) : randInt(25, 60);
  const base = expensive ? randInt(6, 30) : randInt(60, 320);
  let stock = { 1: base, 2: Math.round(base * (0.25 + rand() * 0.4)), 3: Math.round(base * (0.1 + rand() * 0.3)) };
  if (lowStockIds.has(id)) {
    stock = { 1: Math.max(1, Math.round(minStock * 0.4)), 2: Math.round(minStock * 0.2), 3: 0 };
  }
  return {
    id,
    sku: `${cat.code}-${String(categoryCounters[categoryId]).padStart(3, '0')}`,
    barcode: ean13(`622${String(1000000 + id * 7919).padStart(9, '0')}`),
    name,
    nameEn,
    categoryId,
    unit,
    cost: Math.round(cost * 0.92), // ~25% average gross margin
    price,
    minStock,
    stock,
    description: '',
    active: true,
    createdAt: iso(daysAgo(randInt(300, 400))),
    updatedAt: iso(daysAgo(randInt(1, 60))),
  };
});

const CITIES = ['cairo', 'giza', 'alexandria', 'mansoura', 'tanta', 'assiut', 'ismailia', 'zagazig'];

const customerRows = [
  ['عميل نقدي', 'Walk-in Customer', 'individual'],
  ['شركة النيل للمقاولات', 'Nile Contracting Co.', 'company'],
  ['مجموعة الدلتا الطبية', 'Delta Medical Group', 'company'],
  ['مدارس المستقبل الدولية', 'Future International Schools', 'company'],
  ['شركة الأهرام للاستثمار العقاري', 'Al Ahram Real Estate Investment', 'company'],
  ['مستشفى السلام التخصصي', 'Al Salam Specialized Hospital', 'company'],
  ['مكتب الفجر للمحاسبة', 'Al Fajr Accounting Office', 'company'],
  ['شركة سما للسياحة', 'Sama Tourism Co.', 'company'],
  ['أكاديمية الريادة', 'Riyada Academy', 'company'],
  ['شركة الحصن للأمن', 'Al Hisn Security Co.', 'company'],
  ['مطاعم بيت الشام', 'Beit El Sham Restaurants', 'company'],
  ['صيدليات الشفاء', 'Al Shifa Pharmacies', 'company'],
  ['شركة رواد التقنية', 'Tech Pioneers Co.', 'company'],
  ['مكتب الأمانة للمحاماة', 'Al Amana Law Office', 'company'],
  ['مصنع النور للبلاستيك', 'Al Nour Plastics Factory', 'company'],
  ['شركة الوادي للنقل', 'Al Wadi Transport Co.', 'company'],
  ['مركز إبداع للتدريب', 'Ebdaa Training Center', 'company'],
  ['أحمد محمود عبد الله', 'Ahmed Mahmoud Abdallah', 'individual'],
  ['محمد السيد حسن', 'Mohamed El Sayed Hassan', 'individual'],
  ['منى إبراهيم فؤاد', 'Mona Ibrahim Fouad', 'individual'],
  ['خالد عبد الرحمن', 'Khaled Abdel Rahman', 'individual'],
  ['سارة مصطفى كامل', 'Sara Moustafa Kamel', 'individual'],
  ['عمرو جمال الدين', 'Amr Gamal El Din', 'individual'],
  ['ياسمين أشرف', 'Yasmine Ashraf', 'individual'],
];

const phone = () => `01${pick(['0', '1', '2', '5'])}${String(randInt(10000000, 99999999))}`;

const customers = customerRows.map(([name, nameEn, type], i) => {
  const id = i + 1;
  const isWalkIn = id === 1;
  return {
    id,
    code: `CUS-${String(id).padStart(4, '0')}`,
    name,
    nameEn,
    type,
    phone: isWalkIn ? '' : phone(),
    email: isWalkIn || type === 'individual' ? '' : `info@customer${id}.example`,
    city: isWalkIn ? 'cairo' : pick(CITIES),
    address: '',
    taxNumber: type === 'company' ? `${randInt(100, 999)}-${randInt(100, 999)}-${randInt(100, 999)}` : '',
    creditLimit: isWalkIn ? 0 : type === 'company' ? pick([300000, 500000, 750000, 1000000]) : pick([50000, 100000, 150000]),
    isWalkIn,
    active: true,
    notes: '',
    createdAt: iso(daysAgo(randInt(330, 400))),
  };
});

const supplierRows = [
  ['شركة المتحدة للتوزيع', 'United Distribution Co.', [1]],
  ['الشرق الأوسط للحاسبات', 'Middle East Computers', [1, 2]],
  ['النخبة للإلكترونيات', 'Elite Electronics', [2]],
  ['شركة الطباعة الذكية', 'Smart Printing Solutions', [3]],
  ['مؤسسة الرواد للأدوات المكتبية', 'Al Rowad Office Supplies', [4, 3]],
  ['شركة الفارس للأثاث', 'Al Fares Furniture', [5]],
  ['مستلزمات الشبكات الحديثة', 'Modern Network Supplies', [6]],
  ['شركة الواحة للمواد الغذائية', 'Oasis Food Supplies', [7]],
  ['مصنع الجودة للمنظفات', 'Quality Detergents Factory', [8]],
  ['شركة السهم للتجارة', 'Al Sahm Trading', [4, 7, 8]],
];
const suppliers = supplierRows.map(([name, nameEn, categoryIds], i) => {
  const id = i + 1;
  return {
    id,
    code: `SUP-${String(id).padStart(4, '0')}`,
    name,
    nameEn,
    contactPerson: pick(['م. هشام رضا', 'أ. وليد سعيد', 'أ. ريهام نبيل', 'م. شريف عادل', 'أ. نهى مجدي']),
    phone: phone(),
    email: `sales@supplier${id}.example`,
    city: pick(CITIES),
    address: '',
    taxNumber: `${randInt(100, 999)}-${randInt(100, 999)}-${randInt(100, 999)}`,
    paymentTermsDays: pick([15, 30, 45, 60]),
    categoryIds,
    active: true,
    notes: '',
    createdAt: iso(daysAgo(randInt(360, 420))),
  };
});

// ---------- HR ----------
const employeeRows = [
  ['أحمد حسن', 'Ahmed Hassan', 'management', 'general_manager', 65000],
  ['منى عادل', 'Mona Adel', 'sales', 'sales_manager', 38000],
  ['محمود سمير', 'Mahmoud Samir', 'accounting', 'chief_accountant', 34000],
  ['نورهان خالد', 'Nourhan Khaled', 'sales', 'cashier', 12500],
  ['إسلام فتحي', 'Islam Fathy', 'warehouse', 'warehouse_manager', 24000],
  ['هبة محمد', 'Heba Mohamed', 'hr', 'hr_manager', 30000],
  ['طارق يوسف', 'Tarek Youssef', 'warehouse', 'storekeeper', 11000],
  ['رامي عاطف', 'Ramy Atef', 'warehouse', 'storekeeper', 10500],
  ['دينا شوقي', 'Dina Shawky', 'accounting', 'accountant', 16000],
  ['كريم ناصر', 'Karim Nasser', 'sales', 'sales_rep', 14000],
  ['ريم عبد العزيز', 'Reem Abdelaziz', 'sales', 'sales_rep', 13500],
  ['يوسف إبراهيم', 'Youssef Ibrahim', 'sales', 'cashier', 11800],
  ['شيماء رضا', 'Shaimaa Reda', 'hr', 'hr_specialist', 14500],
  ['عمر الشريف', 'Omar El Sherif', 'it', 'it_specialist', 22000],
  ['مصطفى كمال', 'Moustafa Kamal', 'warehouse', 'driver', 9000],
  ['ندى سامي', 'Nada Samy', 'accounting', 'accountant', 15500],
  ['حسام الدين علي', 'Hossam El Din Ali', 'sales', 'sales_rep', 13000],
  ['آية مجدي', 'Aya Magdy', 'sales', 'cashier', 11500],
  ['محمد عبد الفتاح', 'Mohamed Abdelfattah', 'it', 'it_specialist', 21000],
  ['سلمى طارق', 'Salma Tarek', 'management', 'executive_assistant', 17000],
];
const employees = employeeRows.map(([name, nameEn, department, position, salary], i) => {
  const id = i + 1;
  return {
    id,
    code: `EMP-${String(id).padStart(4, '0')}`,
    name,
    nameEn,
    email: `employee${id}@tadbeer.test`,
    phone: phone(),
    nationalId: String(29000000000000 + randInt(1000000, 9999999) * 1000 + id),
    department,
    position,
    salary,
    hireDate: iso(daysAgo(randInt(120, 2200), 9)).slice(0, 10),
    status: id === 15 ? 'on_leave' : 'active',
    gender: [1, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19].includes(id) ? 'male' : 'female',
    address: '',
    createdAt: iso(daysAgo(randInt(120, 400))),
  };
});

const roles = [
  { id: 1, key: 'admin', name: 'مدير النظام', nameEn: 'System Administrator', description: 'صلاحيات كاملة على النظام', descriptionEn: 'Full access to the whole system', permissions: [ALL_PERMISSIONS], isSystem: true },
  {
    id: 2, key: 'manager', name: 'مدير عام', nameEn: 'General Manager', description: 'إدارة العمليات اليومية والتقارير', descriptionEn: 'Runs daily operations and reports', isSystem: false,
    permissions: Object.values(PERMISSIONS).filter((p) => ![PERMISSIONS.USERS_MANAGE, PERMISSIONS.ROLES_MANAGE, PERMISSIONS.SETTINGS_MANAGE].includes(p)),
  },
  {
    id: 3, key: 'accountant', name: 'محاسب', nameEn: 'Accountant', description: 'الفواتير والمدفوعات والتقارير المالية', descriptionEn: 'Invoices, payments and financial reports', isSystem: false,
    permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.SALES_VIEW, PERMISSIONS.PURCHASES_VIEW, PERMISSIONS.CUSTOMERS_VIEW, PERMISSIONS.SUPPLIERS_VIEW, PERMISSIONS.PAYMENTS_VIEW, PERMISSIONS.PAYMENTS_CREATE, PERMISSIONS.REPORTS_VIEW, PERMISSIONS.PRODUCTS_VIEW],
  },
  {
    id: 4, key: 'cashier', name: 'كاشير', nameEn: 'Cashier', description: 'البيع من نقطة البيع وإدارة العملاء', descriptionEn: 'Sells through the POS and manages customers', isSystem: false,
    permissions: [PERMISSIONS.POS_ACCESS, PERMISSIONS.SALES_VIEW, PERMISSIONS.CUSTOMERS_VIEW, PERMISSIONS.CUSTOMERS_MANAGE, PERMISSIONS.PRODUCTS_VIEW],
  },
  {
    id: 5, key: 'storekeeper', name: 'أمين مخزن', nameEn: 'Storekeeper', description: 'المنتجات والمخازن واستلام المشتريات', descriptionEn: 'Products, warehouses and receiving purchases', isSystem: false,
    permissions: [PERMISSIONS.PRODUCTS_VIEW, PERMISSIONS.PRODUCTS_CREATE, PERMISSIONS.PRODUCTS_UPDATE, PERMISSIONS.INVENTORY_ADJUST, PERMISSIONS.WAREHOUSES_MANAGE, PERMISSIONS.PURCHASES_VIEW, PERMISSIONS.PURCHASES_RECEIVE, PERMISSIONS.SUPPLIERS_VIEW],
  },
  {
    id: 6, key: 'hr', name: 'موارد بشرية', nameEn: 'HR Officer', description: 'إدارة بيانات الموظفين', descriptionEn: 'Manages employee records', isSystem: false,
    permissions: [PERMISSIONS.EMPLOYEES_VIEW, PERMISSIONS.EMPLOYEES_MANAGE, PERMISSIONS.DASHBOARD_VIEW],
  },
].map((r) => ({ ...r, createdAt: iso(daysAgo(420)) }));

const users = [
  { id: 1, name: 'أحمد حسن', nameEn: 'Ahmed Hassan', email: 'admin@tadbeer.test', password: 'admin123', roleId: 1, employeeId: 1 },
  { id: 2, name: 'منى عادل', nameEn: 'Mona Adel', email: 'manager@tadbeer.test', password: 'manager123', roleId: 2, employeeId: 2 },
  { id: 3, name: 'محمود سمير', nameEn: 'Mahmoud Samir', email: 'accountant@tadbeer.test', password: 'account123', roleId: 3, employeeId: 3 },
  { id: 4, name: 'نورهان خالد', nameEn: 'Nourhan Khaled', email: 'cashier@tadbeer.test', password: 'cashier123', roleId: 4, employeeId: 4 },
  { id: 5, name: 'إسلام فتحي', nameEn: 'Islam Fathy', email: 'store@tadbeer.test', password: 'store123', roleId: 5, employeeId: 5 },
  { id: 6, name: 'هبة محمد', nameEn: 'Heba Mohamed', email: 'hr@tadbeer.test', password: 'hr123', roleId: 6, employeeId: 6 },
].map((u) => ({ ...u, active: true, lastLoginAt: iso(daysAgo(randInt(0, 3))), createdAt: iso(daysAgo(400)) }));

// ---------- transactions ----------
const TAX_RATE = 14;
const salesInvoices = [];
const purchaseOrders = [];
const payments = [];
const stockMovements = [];

function makeLines(productPool, { purchase = false, pos = false } = {}) {
  const count = purchase ? randInt(2, 5) : pickWeighted([[1, 30], [2, 30], [3, 22], [4, 12], [5, 6]]);
  const chosen = shuffle(productPool).slice(0, count);
  return chosen.map((p) => {
    const expensive = p.price >= 2000;
    let qty;
    if (purchase) qty = expensive ? randInt(8, 30) : randInt(80, 300);
    else if (pos) qty = expensive ? randInt(1, 2) : randInt(1, 8);
    else qty = expensive ? randInt(2, 8) : randInt(6, 48); // B2B customers buy in bulk
    const price = purchase ? p.cost : p.price;
    const discount = !purchase && rand() < 0.15 ? round2(qty * price * pick([0.05, 0.1])) : 0;
    return { productId: p.id, name: p.name, nameEn: p.nameEn, sku: p.sku, unit: p.unit, qty, price, cost: p.cost, discount };
  });
}

const salesUsers = [2, 4, 1];
let invSeq = 0;
let paySeq = 0;
let movSeq = 0;

function addMovement({ productId, warehouseId, type, qty, reference, referenceType, referenceId, date, userId, note = '' }) {
  movSeq += 1;
  stockMovements.push({ id: movSeq, productId, warehouseId, type, qty, reference, referenceType, referenceId, note, userId, date });
}

function addPayment({ type, partyType, partyId, invoiceType, invoiceId, invoiceNumber, amount, method, date, userId }) {
  paySeq += 1;
  payments.push({
    id: paySeq,
    number: `${type === 'receipt' ? 'RCV' : 'PAY'}-${String(paySeq).padStart(5, '0')}`,
    type,
    partyType,
    partyId,
    invoiceType,
    invoiceId,
    invoiceNumber,
    amount: round2(amount),
    method,
    reference: method === 'bank_transfer' ? `TRX${randInt(100000, 999999)}` : '',
    notes: '',
    date,
    createdBy: userId,
    createdAt: date,
  });
}

// Sales: 12 months, growing trend
const salesEvents = [];
for (let monthBack = 11; monthBack >= 0; monthBack--) {
  // calendar months; the current month only up to today
  const start = new Date(NOW.getFullYear(), NOW.getMonth() - monthBack, 1);
  const daysInMonth = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const lastDay = monthBack === 0 ? NOW.getDate() : daysInMonth;
  const full = Math.round(34 + (11 - monthBack) * 2.2 + randInt(-4, 5));
  const count = Math.round((full * lastDay) / daysInMonth);
  for (let k = 0; k < count; k++) {
    const d = new Date(start.getFullYear(), start.getMonth(), randInt(1, lastDay), randInt(9, 20), randInt(0, 59));
    salesEvents.push(d > NOW ? new Date(NOW.getTime() - randInt(10, 300) * 60000) : d);
  }
}
// a few sales today
for (let k = 0; k < 6; k++) salesEvents.push(new Date(NOW.getTime() - randInt(10, 480) * 60000));
salesEvents.sort((a, b) => a - b);

for (const date of salesEvents) {
  invSeq += 1;
  const isPos = rand() < 0.38;
  const customer = isPos ? customers[0] : pick(customers.slice(1));
  const lines = makeLines(products, { pos: isPos });
  const discount = !isPos && rand() < 0.12 ? pick([100, 250, 500]) : 0;
  const totals = computeTotals(lines, { discount, taxRate: TAX_RATE });
  const ageDays = (NOW - date) / DAY;
  const warehouseId = isPos ? pick([1, 1, 2, 3]) : pick([1, 1, 1, 2]);
  const userId = isPos ? pick([4, 4, 2]) : pick(salesUsers);
  const cancelled = !isPos && rand() < 0.02;

  let paid = 0;
  if (!cancelled) {
    if (isPos) paid = totals.total;
    else if (ageDays > 75) paid = rand() < 0.94 ? totals.total : round2(totals.total * 0.5);
    else if (ageDays > 30) paid = pickWeighted([[totals.total, 60], [round2(totals.total * 0.4), 25], [0, 15]]);
    else paid = pickWeighted([[totals.total, 35], [round2(totals.total * 0.3), 25], [0, 40]]);
  }

  const invoice = {
    id: invSeq,
    number: `INV-${String(invSeq).padStart(5, '0')}`,
    source: isPos ? 'pos' : 'backoffice',
    customerId: customer.id,
    warehouseId,
    date: iso(date),
    dueDate: iso(new Date(date.getTime() + (isPos ? 0 : 30) * DAY)),
    items: lines,
    subtotal: totals.subtotal,
    discount: totals.discount,
    taxRate: TAX_RATE,
    tax: totals.tax,
    total: totals.total,
    paid: round2(paid),
    status: cancelled ? 'cancelled' : null, // payment status is derived on read
    notes: '',
    createdBy: userId,
    createdAt: iso(date),
  };
  salesInvoices.push(invoice);

  if (!cancelled) {
    for (const l of lines) {
      addMovement({ productId: l.productId, warehouseId, type: 'sale', qty: -l.qty, reference: invoice.number, referenceType: 'sales_invoice', referenceId: invoice.id, date: invoice.date, userId });
    }
  }

  if (paid > 0) {
    const method = isPos ? pickWeighted([['cash', 65], ['card', 30], ['wallet', 5]]) : pickWeighted([['bank_transfer', 55], ['cash', 25], ['card', 10], ['cheque', 10]]);
    const split = !isPos && paid === totals.total && rand() < 0.3;
    const payDate = isPos ? date : new Date(Math.min(NOW.getTime(), date.getTime() + randInt(0, 25) * DAY));
    if (split) {
      const first = round2(paid * 0.5);
      addPayment({ type: 'receipt', partyType: 'customer', partyId: customer.id, invoiceType: 'sale', invoiceId: invoice.id, invoiceNumber: invoice.number, amount: first, method, date: iso(payDate), userId: 3 });
      const second = new Date(Math.min(NOW.getTime(), payDate.getTime() + randInt(5, 20) * DAY));
      addPayment({ type: 'receipt', partyType: 'customer', partyId: customer.id, invoiceType: 'sale', invoiceId: invoice.id, invoiceNumber: invoice.number, amount: round2(paid - first), method, date: iso(second), userId: 3 });
    } else {
      addPayment({ type: 'receipt', partyType: 'customer', partyId: customer.id, invoiceType: 'sale', invoiceId: invoice.id, invoiceNumber: invoice.number, amount: paid, method, date: iso(payDate), userId: isPos ? userId : 3 });
    }
  }
}

// Purchases
let poSeq = 0;
const poEvents = [];
for (let monthBack = 11; monthBack >= 0; monthBack--) {
  const count = randInt(3, 5);
  for (let k = 0; k < count; k++) poEvents.push(daysAgo(monthBack * 30 + randInt(0, 29), randInt(9, 16)));
}
poEvents.sort((a, b) => a - b);
for (const date of poEvents) {
  poSeq += 1;
  const supplier = pick(suppliers);
  const pool = products.filter((p) => supplier.categoryIds.includes(p.categoryId));
  const lines = makeLines(pool, { purchase: true }).map(({ cost, ...l }) => ({ ...l, price: cost }));
  const totals = computeTotals(lines, { discount: 0, taxRate: TAX_RATE });
  const ageDays = (NOW - date) / DAY;
  let status = 'received';
  if (ageDays < 6) status = pick(['draft', 'ordered']);
  else if (ageDays < 15) status = pick(['ordered', 'received']);
  if (poSeq % 23 === 0) status = 'cancelled';
  const warehouseId = pick([1, 1, 1, 2, 3]);
  const receivedAt = status === 'received' ? iso(new Date(Math.min(NOW.getTime(), date.getTime() + randInt(2, 6) * DAY))) : null;
  let paid = 0;
  if (status === 'received') paid = ageDays > 50 ? totals.total : pickWeighted([[totals.total, 40], [round2(totals.total * 0.5), 30], [0, 30]]);
  const po = {
    id: poSeq,
    number: `PO-${String(poSeq).padStart(5, '0')}`,
    supplierId: supplier.id,
    warehouseId,
    date: iso(date),
    expectedDate: iso(new Date(date.getTime() + randInt(3, 10) * DAY)),
    dueDate: iso(new Date(date.getTime() + supplier.paymentTermsDays * DAY)),
    items: lines,
    subtotal: totals.subtotal,
    discount: totals.discount,
    taxRate: TAX_RATE,
    tax: totals.tax,
    total: totals.total,
    paid: round2(paid),
    status,
    receivedAt,
    notes: '',
    createdBy: pick([1, 2, 5]),
    createdAt: iso(date),
  };
  purchaseOrders.push(po);
  if (status === 'received') {
    for (const l of lines) {
      addMovement({ productId: l.productId, warehouseId, type: 'purchase', qty: l.qty, reference: po.number, referenceType: 'purchase_order', referenceId: po.id, date: receivedAt, userId: 5 });
    }
  }
  if (paid > 0) {
    addPayment({ type: 'disbursement', partyType: 'supplier', partyId: supplier.id, invoiceType: 'purchase', invoiceId: po.id, invoiceNumber: po.number, amount: paid, method: pick(['bank_transfer', 'bank_transfer', 'cheque', 'cash']), date: receivedAt, userId: 3 });
  }
}

// a few manual adjustments / transfers
for (let k = 0; k < 14; k++) {
  const p = pick(products);
  const date = iso(daysAgo(randInt(1, 120)));
  if (k % 3 === 0) {
    const qty = randInt(2, 10);
    addMovement({ productId: p.id, warehouseId: 1, type: 'transfer_out', qty: -qty, reference: `TRF-${String(k + 1).padStart(4, '0')}`, referenceType: 'transfer', referenceId: k + 1, date, userId: 5, note: 'تحويل إلى مخزن الإسكندرية' });
    addMovement({ productId: p.id, warehouseId: 2, type: 'transfer_in', qty, reference: `TRF-${String(k + 1).padStart(4, '0')}`, referenceType: 'transfer', referenceId: k + 1, date, userId: 5, note: 'تحويل من المخزن الرئيسي' });
  } else {
    addMovement({ productId: p.id, warehouseId: pick([1, 2, 3]), type: 'adjustment', qty: pick([-3, -2, -1, 1, 2, 5]), reference: `ADJ-${String(k + 1).padStart(4, '0')}`, referenceType: 'adjustment', referenceId: k + 1, date, userId: 5, note: pick(['جرد دوري', 'تالف', 'تسوية فرق جرد']) });
  }
}
stockMovements.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach((m, i) => (m.id = i + 1));

// ---------- notifications & activity ----------
let notifSeq = 0;
const notifications = [];
const addNotification = (n) => notifications.push({ id: ++notifSeq, read: false, ...n });

addNotification({ type: 'system', params: {}, link: '/', permission: null, read: true, createdAt: iso(daysAgo(14)) });
for (const p of products.filter((x) => lowStockIds.has(x.id))) {
  const qty = Object.values(p.stock).reduce((a, b) => a + b, 0);
  addNotification({ type: 'low_stock', params: { product: p.name, productEn: p.nameEn, qty, min: p.minStock }, link: `/inventory/products?status=low`, permission: PERMISSIONS.PRODUCTS_VIEW, createdAt: iso(daysAgo(randInt(0, 4))) });
}
const overdue = salesInvoices.filter((i) => i.status !== 'cancelled' && i.paid < i.total && new Date(i.dueDate) < NOW).slice(-3);
for (const inv of overdue) {
  addNotification({ type: 'invoice_overdue', params: { number: inv.number, amount: round2(inv.total - inv.paid) }, link: `/sales/invoices/${inv.id}`, permission: PERMISSIONS.PAYMENTS_VIEW, createdAt: iso(daysAgo(randInt(0, 6))) });
}
for (const po of purchaseOrders.filter((p) => p.status === 'received').slice(-2)) {
  addNotification({ type: 'purchase_received', params: { number: po.number }, link: `/purchases/orders/${po.id}`, permission: PERMISSIONS.PURCHASES_VIEW, read: true, createdAt: po.receivedAt });
}
notifications.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).forEach((n, i) => (n.id = i + 1));

const activities = [];
const recentInvoices = salesInvoices.slice(-14);
for (const inv of recentInvoices) {
  activities.push({ userId: inv.createdBy, action: inv.source === 'pos' ? 'pos_sale' : 'created', entity: 'sales_invoice', entityId: inv.id, label: inv.number, createdAt: inv.createdAt });
}
for (const po of purchaseOrders.slice(-5)) {
  activities.push({ userId: po.createdBy, action: 'created', entity: 'purchase_order', entityId: po.id, label: po.number, createdAt: po.createdAt });
  if (po.receivedAt) activities.push({ userId: 5, action: 'received', entity: 'purchase_order', entityId: po.id, label: po.number, createdAt: po.receivedAt });
}
for (const pay of payments.filter((p) => p.type === 'receipt' && p.method !== 'cash').slice(-5)) {
  activities.push({ userId: pay.createdBy, action: 'created', entity: 'payment', entityId: pay.id, label: pay.number, createdAt: pay.date });
}
activities.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).forEach((a, i) => (a.id = i + 1));

const settings = {
  company: {
    name: 'شركة تدبير للتجارة والتوزيع',
    nameEn: 'Tadbeer Trading & Distribution',
    taxNumber: '512-345-678',
    commercialRegister: '154872',
    phone: '0225550100',
    email: 'info@tadbeer.test',
    address: '15 شارع عباس العقاد، مدينة نصر، القاهرة',
    addressEn: '15 Abbas El Akkad St, Nasr City, Cairo',
  },
  currency: 'EGP',
  taxRate: TAX_RATE,
  invoicePrefix: 'INV',
  purchasePrefix: 'PO',
  defaultWarehouseId: 1,
  lowStockAlerts: true,
  receiptFooter: 'شكراً لتعاملكم معنا - البضاعة المباعة ترد خلال 14 يوماً',
  receiptFooterEn: 'Thank you for your business - returns accepted within 14 days',
};

const meta = { generatedAt: iso(NOW), version: 1 };

const files = {
  categories, warehouses, products, customers, suppliers, employees, roles, users,
  salesInvoices, purchaseOrders, payments, stockMovements, notifications, activities, settings, meta,
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(path.join(OUT_DIR, `${name}.json`), JSON.stringify(data, null, 2) + '\n', 'utf8');
}
console.log(
  `Seed written to ${OUT_DIR}\n` +
    Object.entries(files)
      .filter(([, d]) => Array.isArray(d))
      .map(([n, d]) => `  ${n.padEnd(16)} ${d.length}`)
      .join('\n'),
);
