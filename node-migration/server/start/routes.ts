/** T4 — قراءة فقط. /login وما سواه يبقى عند Laravel (كما سيكون خلف nginx). */
import router from '@adonisjs/core/services/router'
import { assertLang } from '../app/t5/lang.js'
import { registerFromManifest } from '../app/manifest/register.js'

// ملفّ الترجمة الإنجليزيّة جزءٌ من البناء (scripts/prepare-lang.mjs): غيابه يُسقط الإقلاع بدل 500 عند أوّل صفحة إنجليزيّة
assertLang()
// C13: ‎/admin/dashboard‎ من C10 (ولـC2 نسخةٌ ثانية في routes_c2_dashboard.ts لم تُربط)، ‎/pos/checkout‎ من C5، ‎/admin/customer-payments‎ من C6 — بدل T4/T3/T3C
const T4Controller = () => import('#controllers/t4_controller')

router.get('/route-groups/:group', [T4Controller, 'routeGroup']).where('group', /^[a-z]+$/)
router.get('/__t4/decisions', [T4Controller, 'decisions'])
router.get('/__t4/group-sizes', [T4Controller, 'groupSizes'])

// T2 — عمليّة ماليّة واحدة منقولة
const T2Controller = () => import('#controllers/t2_controller')
router.post('/admin/expenses', [T2Controller, 'expenseStore'])


// T3C — تحصيلٌ لاحق على فاتورة عميل (شاشة الذمم) وإلغاء بيعةٍ نقديّة بردّ نقاطها

// T3D — المرتجع الجزئيّ لبند (إنقاص الكمّيّة أو حذفه) من شاشة المبيعات؛ بابُ الصندوق نفسُه يبقى 501
const T3dController = () => import('#controllers/t3d_controller')
router.put('/admin/orders/:number/items/:item', [T3dController, 'returnLine'])

// T5A — قراءة المنتجات والمخزون والإضافات (قراءة فقط)
const T5aController = () => import('#controllers/t5a_controller')
router.get('/admin/inventory', [T5aController, 'inventoryIndex'])
router.get('/admin/inventory/stocktake', [T5aController, 'stocktake'])
router.get('/admin/inventory/adjustments', [T5aController, 'adjustments'])
// ط0: مثالٌ أوّل على التسجيل من المانيفست (المسار والطريقة والوسائط من manifest/routes.json باسم مسار Laravel) — بقيّة المسارات أدناه تبقى كما كانت
registerFromManifest({ 'admin.addons.index': [T5aController, 'addons'] })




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

// T12 — لوحة المنصّة (ملفّ مستقلّ لتقليل التعارض مع المسارات الأخرى)
await import('./routes_t12.js')

// ── C13: ملفّات العمّال (سطرٌ لكلٍّ من PROGRESS §8). الاستيرادُ الساكن يُنفَّذ قبل متن هذا الملفّ، فمساراتُهم أسبقُ من مسارات T أعلاه.
import './routes_c2.js'
import './routes_c4.js'
import './routes_c5.js'
import './routes_c6.js'
import './routes_c7.js'
import './routes_c8.js'
import './routes_c9.js'
import './routes_c10.js'
import './routes_c11.js'
import './routes_c14.js'
import './routes_c15.js'
import './routes_c16.js'
import './links_c2.js' // C2: نسخة c2/wiring/paid_links.ts
await import('./routes_c12.js')
