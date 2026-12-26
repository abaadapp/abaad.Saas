// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'
import { WhatsAppEvent as Base } from '../../../invoices/generated/classes/WhatsAppEvent.js'
import { extend } from '../../render/extend.js'

export const WhatsAppEvent: any = extend(
  Base,
  class extends (Base as any) {
    static get ALL(): any {
      return R.once(this, 'ALL', () =>
        R.l(
          WhatsAppEvent.ORDER_RECEIVED,
          WhatsAppEvent.ORDER_CONFIRMED,
          WhatsAppEvent.ORDER_READY,
          WhatsAppEvent.ORDER_OUT_FOR_DELIVERY,
          WhatsAppEvent.ORDER_DELIVERED,
          WhatsAppEvent.INVOICE_DUE_SOON,
          WhatsAppEvent.INVOICE_OVERDUE,
          WhatsAppEvent.INVOICE_PAID
        )
      )
    }
    static get LABELS(): any {
      return R.once(this, 'LABELS', () =>
        R.m(
          [WhatsAppEvent.ORDER_RECEIVED, 'استلام الطلب'],
          [WhatsAppEvent.ORDER_CONFIRMED, 'تأكيد الطلب'],
          [WhatsAppEvent.ORDER_READY, 'جاهزية الطلب'],
          [WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, 'خروج الطلب للتوصيل'],
          [WhatsAppEvent.ORDER_DELIVERED, 'تسليم الطلب'],
          [WhatsAppEvent.INVOICE_DUE_SOON, 'اقتراب استحقاق فاتورة'],
          [WhatsAppEvent.INVOICE_OVERDUE, 'تأخّر سداد فاتورة'],
          [WhatsAppEvent.INVOICE_PAID, 'إرسال الفاتورة بعد دفعها برابط الدفع'],
          [WhatsAppEvent.INVOICE_SEND, 'إرسال الفاتورة عبر واتساب'],
          [WhatsAppEvent.ORDER_PAYMENT_LINK, 'رابط دفع طلب واتساب'],
          [WhatsAppEvent.ORDER_PAID, 'تأكيد دفع طلب واتساب']
        )
      )
    }
    static get ORDER_PAYMENT_LINK(): any {
      return R.once(this, 'ORDER_PAYMENT_LINK', () => 'wa_order_payment_link')
    }
    static get ORDER_PAID(): any {
      return R.once(this, 'ORDER_PAID', () => 'wa_order_paid')
    }
    static label($event: any): any {
      $event = R.s($event)
      return F.__(R.at(WhatsAppEvent.LABELS, $event) ?? $event)
    }
  }
)
