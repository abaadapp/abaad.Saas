/** C8 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c8.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف الباب */
import * as coupons from './coupons.js'
import * as templates from './custom_templates.js'
import * as customers from './customers.js'
import * as customerPages from './customer_pages.js'
import * as orderDetail from './order_detail.js'
import * as orderPages from './order_pages.js'
import * as preparation from './preparation.js'
import { behind } from './gate.js'

/** CheckPlanFeature::ROUTES: ‎admin.coupons.*‎ */
const MARKETING = 'marketing_tools'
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

  ordersIndex = behind(orderPages.index)
  ordersCollection = behind(orderPages.collection)
  ordersSend = behind(orderDetail.send)
  ordersContactRecipient = behind(orderDetail.contactRecipient)
  ordersReviewRequest = behind(orderDetail.reviewRequest)
  ordersReviewInvite = behind(orderDetail.reviewInvite)
  ordersStatusNotice = behind(orderDetail.statusNotice)
  ordersDetails = behind(orderDetail.updateDetails)

  preparationIndex = behind(preparation.index)
  preparationCheck = behind(preparation.check)
  preparationTimeline = behind(preparation.timeline)
  taskTimeline = behind(preparation.invoiceTimeline)
  taskRequeue = behind(preparation.invoiceRequeue)
  taskPrintConfirm = behind(preparation.invoicePrintConfirm)
  taskMove = behind(preparation.invoiceMove)
}
