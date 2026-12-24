/** T4 — قراءة فقط. /login وما سواه يبقى عند Laravel (كما سيكون خلف nginx). */
import router from '@adonisjs/core/services/router'
import { assertLang } from '../app/t5/lang.js'
import { registerFromManifest } from '../app/manifest/register.js'

// ملفّ الترجمة الإنجليزيّة جزءٌ من البناء (scripts/prepare-lang.mjs): غيابه يُسقط الإقلاع بدل 500 عند أوّل صفحة إنجليزيّة
assertLang()
const T4Controller = () => import('#controllers/t4_controller')

router.get('/admin/branches', [T4Controller, 'branches'])
router.get('/admin/dashboard', [T4Controller, 'entry']).as('t4.entry.dashboard')
router.put('/admin/branches/:id', [T4Controller, 'branchUpdate']).where('id', router.matchers.number())
router.get('/route-groups/:group', [T4Controller, 'routeGroup']).where('group', /^[a-z]+$/)
router.get('/__t4/decisions', [T4Controller, 'decisions'])
router.get('/__t4/group-sizes', [T4Controller, 'groupSizes'])

// T2 — عمليّة ماليّة واحدة منقولة
const T2Controller = () => import('#controllers/t2_controller')
router.post('/admin/expenses', [T2Controller, 'expenseStore'])

// T3 — بيعة الصندوق منقولةً
const T3Controller = () => import('#controllers/t3_controller')
router.post('/pos/checkout', [T3Controller, 'checkout'])

// T3C — تحصيلٌ لاحق على فاتورة عميل (شاشة الذمم) وإلغاء بيعةٍ نقديّة بردّ نقاطها
const T3cController = () => import('#controllers/t3c_controller')
router.post('/admin/customer-payments', [T3cController, 'pay'])
router.delete('/admin/orders/:number', [T3cController, 'destroyOrder'])

// T3D — المرتجع الجزئيّ لبند (إنقاص الكمّيّة أو حذفه) من شاشة المبيعات؛ بابُ الصندوق نفسُه يبقى 501
const T3dController = () => import('#controllers/t3d_controller')
router.put('/admin/orders/:number/items/:item', [T3dController, 'returnLine'])
router.put('/pos/orders/:number/items/:item', [T3dController, 'returnLinePos'])

// T5A — قراءة المنتجات والمخزون والإضافات (قراءة فقط)
const T5aController = () => import('#controllers/t5a_controller')
router.get('/admin/products/stock-feed', [T5aController, 'stockFeed'])
router.get('/admin/inventory', [T5aController, 'inventoryIndex'])
router.get('/admin/inventory/stocktake', [T5aController, 'stocktake'])
router.get('/admin/inventory/adjustments', [T5aController, 'adjustments'])
// ط0: مثالٌ أوّل على التسجيل من المانيفست (المسار والطريقة والوسائط من manifest/routes.json باسم مسار Laravel) — بقيّة المسارات أدناه تبقى كما كانت
registerFromManifest({ 'admin.addons.index': [T5aController, 'addons'] })
router.get('/admin/products', [T5aController, 'productsIndex'])
router.get('/admin/products/create', [T5aController, 'productsCreate']).as('t5a.products.create')
router.get('/admin/products/:id', [T5aController, 'productsShow']).as('t5a.products.show').where('id', router.matchers.number())
router.get('/admin/products/:id/edit', [T5aController, 'productsEdit']).as('t5a.products.edit').where('id', router.matchers.number())

// T11 — إشعارات واتساب (الحارس والتوقيع وحالات التسليم؛ الرسائل الواردة 501 — انظر reports/T11-routes.md)
const T11Controller = () => import('#controllers/t11_controller')
router.get('/webhooks/whatsapp', [T11Controller, 'verify'])
router.post('/webhooks/whatsapp', [T11Controller, 'handle'])
router.get('/webhooks/whatsapp/m/:key', [T11Controller, 'verifyOwn']).where('key', /^[A-Za-z0-9]{32,64}$/)
router.post('/webhooks/whatsapp/m/:key', [T11Controller, 'handleOwn']).where('key', /^[A-Za-z0-9]{32,64}$/)

// T11: admin/whatsapp-inbox/* — الثابتة قبل :chat
const T11Employee = () => import('#controllers/t11_employee_controller')
const T11Integrations = () => import('#controllers/t11_integrations_controller')
const T11Inbox = () => import('#controllers/t11_inbox_controller')
router.post('/admin/employees/whatsapp-inbox', [T11Employee, 'inboxAccess']).as('admin.employees.inboxAccess')
router.post('/admin/integrations/whatsapp/numbers', [T11Integrations, 'numbers']).as('admin.integrations.whatsapp.numbers')
router.post('/admin/integrations/whatsapp/mode', [T11Integrations, 'mode']).as('admin.integrations.whatsapp.mode')
router.post('/admin/integrations/whatsapp/auto-reply', [T11Integrations, 'autoReply']).as('admin.integrations.whatsapp.autoReply')
router.post('/admin/integrations/whatsapp/guided-orders', [T11Integrations, 'guidedOrders']).as('admin.integrations.whatsapp.guidedOrders')
router.get('/admin/whatsapp-inbox', [T11Inbox, 'index']).as('admin.whatsappInbox.index')
router.get('/admin/whatsapp-inbox/poll', [T11Inbox, 'poll']).as('admin.whatsappInbox.poll')
router.get('/admin/whatsapp-inbox/from/:message', [T11Inbox, 'open']).as('admin.whatsappInbox.open')
router.get('/admin/whatsapp-inbox/attachments/:attachment', [T11Inbox, 'attachment']).as('admin.whatsappInbox.attachment')
router.get('/admin/whatsapp-inbox/:chat/older', [T11Inbox, 'older']).as('admin.whatsappInbox.older')
router.post('/admin/whatsapp-inbox/:chat/reply', [T11Inbox, 'send']).as('admin.whatsappInbox.reply')
router.post('/admin/whatsapp-inbox/:chat/follow-up', [T11Inbox, 'send']).as('admin.whatsappInbox.followUp')
router.post('/admin/whatsapp-inbox/:chat/order/close', [T11Inbox, 'send']).as('admin.whatsappInbox.order.close')
router.post('/admin/whatsapp-inbox/:chat/order/resend-link', [T11Inbox, 'send']).as('admin.whatsappInbox.order.resendLink')
router.post('/admin/whatsapp-inbox/:chat/order/resend-paid', [T11Inbox, 'send']).as('admin.whatsappInbox.order.resendPaid')
router.post('/admin/whatsapp-inbox/:chat/order/take-over', [T11Inbox, 'send']).as('admin.whatsappInbox.order.takeOver')

// T11: إنستقرام — إشعارات Meta
const T11Ig = () => import('#controllers/t11_instagram_controller')
router.get('/webhooks/instagram', [T11Ig, 'verify'])
router.post('/webhooks/instagram', [T11Ig, 'handle'])
router.post('/webhooks/instagram/deauthorize', [T11Ig, 'deauthorize'])
router.post('/webhooks/instagram/deletion', [T11Ig, 'deletion'])
router.get('/instagram/deletion/:code', [T11Ig, 'status']).where('code', /^[A-Z0-9]{12}$/)

// T5B — كتابة المخزون الفوريّة (تعديلات، جرد، حركة يدويّة) والمنتج بلا صور/وصفات/مقاسات
const T5bController = () => import('#controllers/t5b_controller')
router.post('/admin/inventory/adjustments', [T5bController, 'adjustmentStore'])
router.post('/admin/inventory/stocktake', [T5bController, 'stocktakeApply'])
router.post('/admin/inventory/movements', [T5bController, 'movementStore'])
registerFromManifest({
  'admin.inventory.stockCount': [T5bController, 'stockCountShow'],
  'admin.inventory.stockCount.start': [T5bController, 'stockCountStart'],
  'admin.inventory.stockCount.lines': [T5bController, 'stockCountLines'],
  'admin.inventory.stockCount.empty': [T5bController, 'stockCountEmpty'],
  'admin.inventory.stockCount.approve': [T5bController, 'stockCountApprove'],
  'admin.inventory.stockCount.void': [T5bController, 'stockCountVoid'],
})
router.post('/admin/products', [T5bController, 'productStore'])
router.put('/admin/products/:id', [T5bController, 'productUpdate']).where('id', router.matchers.number())
router.patch('/admin/products/:id/quick', [T5bController, 'productQuick']).where('id', router.matchers.number())
router.post('/admin/products/:id/toggle', [T5bController, 'productToggle']).where('id', router.matchers.number())
router.delete('/admin/products/:id', [T5bController, 'productDestroy']).where('id', router.matchers.number())

// T12 — لوحة المنصّة (ملفّ مستقلّ لتقليل التعارض مع المسارات الأخرى)
await import('./routes_t12.js')
// T5F — نقل المخزون بين الفروع
await import('./routes_t5f.js')
