/** C5 — مساراتُ الصندوق. الطريقةُ والمسارُ وقيودُه من المانيفست؛ يلزمه سطرُ استيرادٍ في start/routes.ts (PROGRESS-C5 §8، وc5/hooks.py في نسخة الاختبار) */
import router from '@adonisjs/core/services/router'
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/pos/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'pos.index': [C, 'index'],
  'pos.catalog-feed': [C, 'catalogFeed'],
  'pos.cashier': [C, 'chooseCashier'],
  'pos.cashier.select': [C, 'selectCashier'],
  'pos.cashier.leave': [C, 'leaveCashier'],
  'pos.lock': [C, 'lock'],
  'pos.currency.switch': [C, 'switchCurrency'],
  'pos.language.update': [C, 'language'],
  'pos.setup': [C, 'setup'],
  'pos.setup.activate': [C, 'activate'],
  'pos.checkout': [C, 'checkout'],
  'pos.hold': [C, 'hold'],
  'pos.till-ticket': [C, 'tillTicket'],
  'pos.outbox.status': [C, 'outboxStatus'],
  'pos.movements.store': [C, 'storeMovement'],
  'pos.coupon.apply': [C, 'applyCoupon'],
  'pos.orders': [C, 'orders'],
  'pos.orders.resume': [C, 'resume'],
  'pos.order-details': [C, 'orderDetails'],
  'pos.orders.discard': [C, 'discard'],
  'pos.orders.items.update': [C, 'editItem'],
  'pos.orders.items.addons.update': [C, 'editAddon'],
  'pos.orders.payment.update': [C, 'editPayment'],
  'pos.orders.items.store': [C, 'addItem'],
  'pos.orders.items.replace': [C, 'replaceItem'],
  'pos.orders.items.note': [C, 'noteItem'],
  'pos.orders.balance.collect': [C, 'collectBalance'],
  'pos.payments': [C, 'payments'],
  'pos.receipts': [C, 'receipts'],
  'pos.receipts.search': [C, 'searchReceipts'],
  'pos.receipts.show': [C, 'showReceipt'],
  'pos.receipt.pdf': [C, 'receipt'],
  'pos.receipt.paper': [C, 'receiptPaper'],
  'pos.printJobs.pdf': [C, 'jobPaper'],
  'pos.printJobs.index': [C, 'printJobs'],
  'pos.printJobs.claim': [C, 'claimJob'],
  'pos.printJobs.ack': [C, 'ackJob'],
  'pos.printJobs.confirm': [C, 'confirmJob'],
  'pos.customers': [C, 'customers'],
  'pos.customers.store': [C, 'storeCustomer'],
  'pos.tillCustomers.sync': [C, 'syncCustomers'],
  'pos.tillCustomers.show': [C, 'tillCustomer'],
  'pos.occasions.store': [C, 'storeOccasion'],
  'pos.me': [C, 'me'],
  'pos.settings': [C, 'settings'],
}
registerFromManifest(ROUTES)
// ‎Route::match(['get', 'post'])‎: اسمٌ واحدٌ لصفّين في Laravel، والمسجِّلُ هنا لا يقبل الاسمَ مرّتين — فاسمُ POST بلاحقةٍ يسقطها http.ts
registerFromManifest({ 'pos.stock-feed': [C, 'stockFeed'] }, { onlyMethods: ['GET'] })
router.post('/pos/stock-feed', [C, 'stockFeed'] as any).as('pos.stock-feed:post')

const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)
manual.push('/pos/stock-feed')

// ── العملاءُ المحتملون في لوحة المنصّة (CLAIMS 24-12: من L-T12 إلى C5). المحادثاتُ عند C14
const Crm = () => import('../app/crm/controller.js')
registerFromManifest(
  Object.fromEntries(
    Object.entries({ index: 'index', show: 'show', store: 'store', update: 'update', stage: 'stage', lose: 'lose', reopen: 'reopen', assign: 'assign', note: 'note', convert: 'convert', 'tasks.store': 'storeTask', 'signup-documents.send': 'send' }).map(([k, m]) => ['super-admin.crm.leads.' + k, [Crm, m]])
  ) as Parameters<typeof registerFromManifest>[0]
)
registerFromManifest({ 'super-admin.crm.tasks.update': [Crm, 'updateTask'] })
