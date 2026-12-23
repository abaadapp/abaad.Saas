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
registerFromManifest({
  'admin.reports.index': at('index'),
  'admin.reports.sales': at('sales'),
  'admin.reports.feed': at('feed'),
  'admin.reports.costs': at('costs'),
  'admin.reports.costs.lines': at('costLines'),
  'admin.reports.waste': at('waste'),
  'admin.reports.export.csv': at('exportCsv'),
  'admin.export.reports': at('exportSales'),
  ...Object.fromEntries(PAGES.map((k) => [`admin.reports.${k}`, C2.screen(k) as any])),
})
