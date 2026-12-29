/** C2 — تقاريرُ المنصّة وملفّا CSV. يُنسخ إلى server/start/routes_c2_platform.ts حيث يوجد C12 (c2/hooks.py) */
import { registerFromManifest } from '../app/manifest/register.js'

const Reports = () => import('../app/reports/platform_reports.js')
registerFromManifest({
  'super-admin.export.businesses': [Reports, 'businesses'],
  'super-admin.export.invoices': [Reports, 'invoices'],
})
