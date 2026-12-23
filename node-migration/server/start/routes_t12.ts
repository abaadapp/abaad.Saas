/** T12 — لوحة المنصّة (super-admin/*). تُستورد بسطرٍ واحد من routes.ts. ما لم يُسجَّل هنا يبقى عند Laravel. المسارات والوسائط وقيود where من manifest/routes.json. */
import { registerFromManifest } from '../app/manifest/register.js'
const T12Controller = () => import('#controllers/t12_controller')

registerFromManifest({
  'super-admin.flower-shops.index': [T12Controller, 'flowerShops'],
  'super-admin.flower-shops.create': [T12Controller, 'flowerShops'],
  'super-admin.flower-shops.show': [T12Controller, 'flowerShops'],
  'super-admin.flower-shops.edit': [T12Controller, 'flowerShops'],
  'super-admin.dashboard': [T12Controller, 'dashboard'],
  'super-admin.dashboard.stats': [T12Controller, 'dashboardStats'],
  'super-admin.businesses.index': [T12Controller, 'businessesIndex'],
  'super-admin.users.index': [T12Controller, 'usersIndex'],
  'super-admin.users.show': [T12Controller, 'usersShow'],
  'super-admin.sectors.index': [T12Controller, 'sectorsIndex'],
  'super-admin.sectors.show': [T12Controller, 'sectorsShow'],
  'super-admin.crm.dashboard': [T12Controller, 'crmDashboard'],
  'super-admin.crm.tasks': [T12Controller, 'crmTasks'],
  'super-admin.crm.pipeline': [T12Controller, 'crmPipeline'],
  'super-admin.crm.reports': [T12Controller, 'crmReports'],
})
