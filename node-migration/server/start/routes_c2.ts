/** C2 — مسارات التقارير. يُستورد من start/routes.ts بسطر واحد: `import './routes_c2.js'` */
import C2 from '#controllers/c2_controller'
import { registerFromManifest } from '../app/manifest/register.js'

const at = (name: string) => [async () => ({ default: C2 }), name] as [() => Promise<any>, string]
const PAGES = [
  'vat',
  'payments',
  'staff',
  'customers',
  'finance',
  'expenses',
  'profit',
  'branches',
  'branchesWeekly',
  'transfers',
  'bank',
  'orders',
  'addons',
  'products',
  'inventory',
  'purchases',
  'suppliers',
  'activity',
  'stocktake',
  'seasons',
  'marketing',
]
/** قوائمُ تُصدَّر ملفًّا: مسارُ CSV ومسارُ Excel لكلٍّ */
const EXCEL = {
  inventory: ['admin.inventory.xlsx', 'صدّر جرد المخزون (Excel)'],
  suppliers: ['admin.suppliers.xlsx', 'صدّر تقرير الموردين (Excel)'],
  transactions: ['admin.finance.xlsx', 'صدّر المعاملات المالية (Excel)'],
  products: ['admin.products.xlsx', 'صدّر المنتجات (Excel)'],
  customers: ['admin.customers.xlsx', 'صدّر تقرير العملاء (Excel)'],
  orders: ['admin.orders.xlsx', 'صدّر قائمة الطلبات (Excel)'],
  expenses: ['admin.expenses.xlsx', 'صدّر المصروفات المسجلة (Excel)'],
} as const
const LISTS = Object.fromEntries(
  Object.entries(EXCEL).flatMap(([name, [excel, log]]) => {
    const list = name as keyof typeof EXCEL
    const csv = `admin.export.${name}`
    return [
      [csv, C2.list(list, csv, null) as any],
      [excel, C2.list(list, excel, log) as any],
    ]
  })
)
registerFromManifest({
  'admin.dashboard.stats': at('dashboardStats'),
  'admin.reports.index': at('index'),
  'admin.reports.sales': at('sales'),
  'admin.reports.feed': at('feed'),
  'admin.reports.costs': at('costs'),
  'admin.reports.costs.lines': at('costLines'),
  'admin.reports.waste': at('waste'),
  'admin.reports.export.csv': at('exportCsv'),
  'admin.reports.export.xlsx': at('exportXlsx'),
  'admin.export.reports': at('exportSales'),
  'admin.reports.xlsx': at('salesXlsx'),
  ...LISTS,
  ...Object.fromEntries(PAGES.map((k) => [`admin.reports.${k}`, C2.screen(k) as any])),
})
