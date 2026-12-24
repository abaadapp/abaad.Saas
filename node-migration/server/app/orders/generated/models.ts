// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
import './classes/AddonStock.js'
import './classes/BilledOrderCancel.js'
import './classes/Books.js'
import './classes/BoutiqueAccess.js'
import './classes/BoutiqueDues.js'
import { BoutiquePieceCheck } from './classes/BoutiquePieceCheck.js'
import './classes/BoutiqueReturns.js'
import './classes/BoutiqueSaleAccrual.js'
import { CollectOnDelivery } from './classes/CollectOnDelivery.js'
import { CollectOnDeliveryController } from './classes/CollectOnDeliveryController.js'
import { Coupon } from './classes/Coupon.js'
import { CouponLimits } from './classes/CouponLimits.js'
import './classes/CustomerFlags.js'
import './classes/CustomerInvoicePreparations.js'
import './classes/CustomerInvoices.js'
import './classes/Demo.js'
import './classes/EarnedPointsOnReturn.js'
import './classes/GiftOrders.js'
import './classes/InvoiceLineDetails.js'
import './classes/Ledger.js'
import './classes/NotesAndEdits.js'
import './classes/Order.js'
import { OrderController } from './classes/OrderController.js'
import { OrderCorrection } from './classes/OrderCorrection.js'
import { OrderDetailController } from './classes/OrderDetailController.js'
import { OrderEdit } from './classes/OrderEdit.js'
import './classes/OrderItem.js'
import { OrderNotice } from './classes/OrderNotice.js'
import './classes/OrderStatus.js'
import { OrderTransition } from './classes/OrderTransition.js'
import { PageController } from './classes/PageController.js'
import './classes/PaymentMethods.js'
import './classes/PointTransaction.js'
import './classes/PreparationController.js'
import { SendWhatsAppOnOrderStatus } from './classes/SendWhatsAppOnOrderStatus.js'
import { StoreTermsVersion } from './classes/StoreTermsVersion.js'
import './classes/Transaction.js'
import { WebsiteConfirmPrint } from './classes/WebsiteConfirmPrint.js'
import './classes/WhatsAppAutomation.js'
import './classes/WhatsAppEvent.js'
import { WhatsAppRecipient } from './classes/WhatsAppRecipient.js'
/** ما لم يكن في الشجرة الأساس؛ وما زيد على أصنافها يُضمّ بالاستيراد */
export const all: any[] = [
  BoutiquePieceCheck,
  CollectOnDelivery,
  CollectOnDeliveryController,
  Coupon,
  CouponLimits,
  OrderController,
  OrderCorrection,
  OrderDetailController,
  OrderEdit,
  OrderNotice,
  OrderTransition,
  PageController,
  SendWhatsAppOnOrderStatus,
  StoreTermsVersion,
  WebsiteConfirmPrint,
  WhatsAppRecipient,
]
