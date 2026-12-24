/** C8 — مساراتُ الطلبات والعملاء والكوبونات. الطريقةُ والمسارُ وقيودُه من المانيفست (PROGRESS-C8 §8 للسطر المطلوب في routes.ts) */
import config from '@adonisjs/core/services/config'
import router from '@adonisjs/core/services/router'
import { C as CONST } from '../app/orders/constants.js'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/orders/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.coupons.store': [C, 'couponsStore'],
  'admin.coupons.limits': [C, 'couponsLimits'],
  'admin.coupons.toggle': [C, 'couponsToggle'],
  'admin.coupons.destroy': [C, 'couponsDestroy'],

  'admin.customOrders.store': [C, 'templatesStore'],
  'admin.customOrders.update': [C, 'templatesUpdate'],
  'admin.customOrders.destroy': [C, 'templatesDestroy'],
  'admin.customOrders.reorder': [C, 'templatesReorder'],

  'admin.customers.index': [C, 'customersIndex'],
  'admin.customers.show': [C, 'customersShow'],
  'admin.customers.store': [C, 'customersStore'],
  'admin.customers.update': [C, 'customersUpdate'],
  'admin.customers.destroy': [C, 'customersDestroy'],
  'admin.customers.language': [C, 'customersLanguage'],
  'admin.customers.internal': [C, 'customersInternal'],
  'admin.customers.note': [C, 'customersNote'],
  'admin.customers.points.adjust': [C, 'customersPoints'],
  'admin.customers.addresses.save': [C, 'customersAddressSave'],
  'admin.customers.addresses.default': [C, 'customersAddressDefault'],
  'admin.customers.addresses.delete': [C, 'customersAddressDelete'],
  'admin.customers.restore': [C, 'customersRestore'],
  'admin.customers.purge': [C, 'customersPurge'],
  'admin.customers.portal.stop': [C, 'portalStop'],
  'admin.customers.portal.allow': [C, 'portalAllow'],
  'admin.customers.portal.poster': [C, 'portalPoster'],

  'admin.orders.index': [C, 'ordersIndex'],
  'admin.customers.export.xlsx': [C, 'customersExport'],
  'admin.customers.import.upload': [C, 'customersImport'],
  'admin.customers.import.preview': [C, 'customersImportPreview'],
  'admin.customers.import.confirm': [C, 'customersImportConfirm'],
  'admin.customers.import.cancel': [C, 'customersImportCancel'],

  'admin.orders.collection': [C, 'ordersCollection'],
  'admin.orders.send': [C, 'ordersSend'],
  'admin.orders.contactRecipient': [C, 'ordersContactRecipient'],
  'admin.orders.reviewRequest': [C, 'ordersReviewRequest'],
  'admin.orders.reviewInvite': [C, 'ordersReviewInvite'],
  'admin.orders.statusNotice': [C, 'ordersStatusNotice'],
  'admin.orders.details.update': [C, 'ordersDetails'],
  'admin.orders.items.update': [C, 'ordersItemUpdate'],
  'admin.orders.items.addons.update': [C, 'ordersItemAddon'],
  'admin.orders.items.store': [C, 'ordersItemStore'],
  'admin.orders.items.replace': [C, 'ordersItemReplace'],
  'admin.orders.items.note': [C, 'ordersItemNote'],
  'admin.orders.payment.update': [C, 'ordersPayment'],
  'admin.orders.balance.collect': [C, 'ordersBalance'],
  'admin.orders.show': [C, 'ordersShow'],
  'admin.orders.collectOnDelivery': [C, 'ordersCollectOnDelivery'],
  'admin.orders.boutique-pieces': [C, 'ordersBoutiquePieces'],
  'admin.orders.boutique-returns': [C, 'ordersBoutiqueReturns'],
  'admin.orders.boutique-checks': [C, 'ordersBoutiqueChecks'],
  'admin.orders.status': [C, 'ordersStatus'],
  'admin.orders.cancelQuestion': [C, 'ordersQuestion'],
  'admin.orders.destroy': [C, 'ordersDestroy'],
  'admin.orders.giftcard': [C, 'orderCardFile'],

  'admin.preparation.index': [C, 'preparationIndex'],
  'admin.preparation.cancelQuestion': [C, 'preparationQuestion'],
  'admin.preparation.move': [C, 'preparationMove'],
  'admin.preparation.check': [C, 'preparationCheck'],
  'admin.preparation.timeline': [C, 'preparationTimeline'],
  'admin.preparation.invoiceTimeline': [C, 'taskTimeline'],
  'admin.preparation.invoiceRequeue': [C, 'taskRequeue'],
  'admin.preparation.invoicePrintConfirm': [C, 'taskPrintConfirm'],
  'admin.preparation.invoiceMove': [C, 'taskMove'],
  'admin.preparation.invoiceDetails': [C, 'taskDetails'],
  'admin.preparation.giftcard': [C, 'preparationCardFile'],
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP، فلا يسبقه إليه قارئُ الإطار
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)

/**
 * «بوابة عملاء RIBBON»: مساراتُها على نطاقها وحده (Route::domain) ومانيفستُ التسجيل يتركُ ما له نطاق.
 * الورقتان (my.paper.sheet وmy.paper.pdf) في routes_c15.
 */
const P = () => import('../app/orders/customer_portal.js')
router
  .group(() => {
    router.get('/my', [P, 'index']).as('my.index')
    router
      .get('/my/paper/:kind/:id', [P, 'paper'])
      .where('kind', /^(?:order|invoice)$/)
      .where('id', /^[1-9][0-9]{0,9}$/)
      .as('my.paper')
    router.post('/my/session', [P, 'login']).as('my.login')
    router.post('/my/logout', [P, 'logout']).as('my.logout')
    router.get('/my/data', [P, 'data']).as('my.data')
    router.get('/my/points', [P, 'points']).as('my.points')
    router.get('/my/logo', [P, 'logo']).as('my.logo')
  })
  .domain(CONST.PORTAL.HOST)
