/** T12 — لوحة المنصّة (super-admin/*). تُستورد بسطرٍ واحد من routes.ts. ما لم يُسجَّل هنا يبقى عند Laravel. */
import router from '@adonisjs/core/services/router'
// Route::pattern('id', '[0-9]+') في web.php: كلّ {id} رقميّ وإلّا 404 قبل أيّ وسيط (حتى للضيف)
const T12Controller = () => import('#controllers/t12_controller')

router.get('/super-admin/flower-shops', [T12Controller, 'flowerShops']).as('t12.flower.index')
router.get('/super-admin/flower-shops/create', [T12Controller, 'flowerShops']).as('t12.flower.create')
router.get('/super-admin/flower-shops/:id', [T12Controller, 'flowerShops']).as('t12.flower.show').where('id', /^[0-9]+$/)
router.get('/super-admin/flower-shops/:id/edit', [T12Controller, 'flowerShops']).as('t12.flower.edit').where('id', /^[0-9]+$/)
router.get('/super-admin/dashboard', [T12Controller, 'dashboard'])
router.get('/super-admin/dashboard/stats', [T12Controller, 'dashboardStats'])
router.get('/super-admin/sectors', [T12Controller, 'sectorsIndex'])
router.get('/super-admin/sectors/:id', [T12Controller, 'sectorsShow']).as('t12.sectors.show').where('id', /^[0-9]+$/)
router.get('/super-admin/crm', [T12Controller, 'crmDashboard'])
router.get('/super-admin/crm/tasks', [T12Controller, 'crmTasks'])
router.get('/super-admin/crm/pipeline', [T12Controller, 'crmPipeline'])
router.get('/super-admin/crm/reports', [T12Controller, 'crmReports'])
