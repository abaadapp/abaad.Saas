/** C8 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c8.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف الباب */
import * as coupons from './coupons.js'
import * as templates from './custom_templates.js'
import * as customers from './customers.js'
import * as customerPages from './customer_pages.js'
import * as customerExport from './customer_export.js'
import * as customerImport from './customer_import.js'
import * as orderDetail from './order_detail.js'
import * as orderPages from './order_pages.js'
import * as preparation from './preparation.js'
import * as task from './task_details.js'
import { behind, type Guards } from './gate.js'
import * as files from './order_files.js'
import * as edit from './order_edit.js'
import * as acts from './acts.js'
import * as portal from './portal_admin.js'

/** CheckPlanFeature::ROUTES: ‎admin.coupons.*‎ */
const MARKETING = { feature: 'marketing_tools' }
const PORTAL: Guards = { throttle: ['ribbon-portal-stop', 30] }
export default class OrdersController {
  couponsStore = behind(coupons.store, MARKETING)
  couponsLimits = behind(coupons.limits, MARKETING)
  couponsToggle = behind(coupons.toggle, MARKETING)
  couponsDestroy = behind(coupons.destroy, MARKETING)

  templatesStore = behind(templates.store)
  templatesUpdate = behind(templates.update)
  templatesDestroy = behind(templates.destroy)
  templatesReorder = behind(templates.reorder)

  customersIndex = behind(customerPages.index)
  customersShow = behind(customerPages.show)
  customersStore = behind(customers.store)
  customersUpdate = behind(customers.update)
  customersDestroy = behind(customers.destroy)
  customersLanguage = behind(customers.language)
  customersInternal = behind(customers.internal)
  customersNote = behind(customers.saveNote)
  customersPoints = behind(customers.adjustPoints)
  customersAddressSave = behind(customers.saveAddress)
  customersAddressDefault = behind(customers.defaultAddress)
  customersAddressDelete = behind(customers.deleteAddress)
  customersRestore = behind(customers.restore)
  customersPurge = behind(customers.purge)

  customersExport = behind(customerExport.xlsx, { export: true })
  customersImport = behind(customerImport.upload)
  customersImportPreview = behind(customerImport.preview)
  customersImportConfirm = behind(customerImport.confirm)
  customersImportCancel = behind(customerImport.cancel)

  ordersIndex = behind(orderPages.index)
  ordersCollection = behind(orderPages.collection)
  ordersSend = behind(orderDetail.send)
  ordersContactRecipient = behind(orderDetail.contactRecipient)
  ordersReviewRequest = behind(orderDetail.reviewRequest)
  ordersReviewInvite = behind(orderDetail.reviewInvite)
  ordersStatusNotice = behind(orderDetail.statusNotice)
  ordersDetails = behind(orderDetail.updateDetails)

  ordersItemUpdate = behind(edit.update)
  ordersItemAddon = behind(edit.addon)
  ordersItemStore = behind(edit.store)
  ordersItemReplace = behind(edit.replace)
  ordersItemNote = behind(edit.note)
  ordersPayment = behind(edit.payment)
  ordersBalance = behind(edit.collect)

  ordersStatus = behind(acts.status)
  ordersDestroy = behind(acts.destroy)
  preparationMove = behind(acts.move)
  ordersQuestion = behind(acts.pageQuestion)
  preparationQuestion = behind(acts.boardQuestion)
  ordersCollectOnDelivery = behind(acts.collectOnDelivery)
  ordersBoutiquePieces = behind(acts.boutiquePieces)
  ordersBoutiqueReturns = behind(acts.boutiqueReturns)
  ordersBoutiqueChecks = behind(acts.boutiqueChecks)
  ordersShow = behind(acts.show)

  preparationIndex = behind(preparation.index)
  preparationCheck = behind(preparation.check)
  preparationTimeline = behind(preparation.timeline)
  taskTimeline = behind(preparation.invoiceTimeline)
  taskRequeue = behind(preparation.invoiceRequeue)
  taskPrintConfirm = behind(preparation.invoicePrintConfirm)
  taskMove = behind(acts.invoiceMove)

  portalStop = behind(portal.stop, PORTAL)
  portalAllow = behind(portal.allow, PORTAL)
  portalPoster = behind(portal.poster)

  taskDetails = behind(task.details, { may: 'customerInvoice.preparation.edit' })
  orderCardFile = behind(files.orderCard)
  preparationCardFile = behind(files.boardCard)
}
