// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { MarketingSettings } from '../../../invoices/generated/classes/MarketingSettings.js'
import { WhatsAppPhone } from '../../../invoices/generated/classes/WhatsAppPhone.js'
import { R, F } from '../../render/runtime.js'

export class OrderNotice {
  static fqcn = 'App\\Support\\OrderNotice'
  static get LINES(): any {
    return R.once(this, 'LINES', () =>
      R.m(
        [WhatsAppEvent.ORDER_CONFIRMED, 'استلمنا طلبك رقم :number، وجارٍ تجهيزه.'],
        [WhatsAppEvent.ORDER_READY, 'طلبك رقم :number جاهز. 🌷'],
        [WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, 'طلبك رقم :number في الطريق إليك. 🚗'],
        [WhatsAppEvent.ORDER_DELIVERED, 'تم تسليم طلبك رقم :number. شكرًا لاختيارك لنا. 🌷']
      )
    )
  }

  static async enabled($businessId: any, $event: any): Promise<any> {
    let $key: any
    $businessId = R.int($businessId)
    $event = R.s($event)
    $key = R.at(WhatsAppEvent.SETTING_KEYS, $event) ?? null
    return (
      $key != null &&
      (R.at(await MarketingSettings.group($businessId, 'whatsapp'), $key) ?? '0') !== '0'
    )
  }

  static event($order: any): any {
    let $event: any
    $event = WhatsAppEvent.forStatus(R.prop($order, 'status'))
    return $event != null && R.at(OrderNotice.LINES, $event) != null ? $event : null
  }

  static async phone($order: any): Promise<any> {
    let _t1: any
    return WhatsAppPhone.normalize(
      R.t((_t1 = R.prop(await R.prop($order, 'customer'), 'phone')))
        ? _t1
        : R.t(R.prop($order, 'is_gift'))
          ? null
          : R.prop($order, 'recipient_phone')
    )
  }

  static async state($order: any): Promise<any> {
    let $empty: any, $event: any, $stamped: any
    $empty = R.m(['event', null], ['show', false], ['reason', null], ['preparedAt', null])
    if ($order == null) {
      return $empty
    }
    $event = OrderNotice.event($order)
    if ($event == null) {
      return $empty
    }
    if (!R.t(await OrderNotice.enabled(R.prop($order, 'business_id'), $event))) {
      return R.m(
        ['event', $event],
        ['show', false],
        ['preparedAt', null],
        [
          'reason',
          F.__('إشعار :event مُطفأ في إعداداتك', R.m(['event', WhatsAppEvent.label($event)])),
        ]
      )
    }
    if ((await OrderNotice.phone($order)) == null) {
      return R.m(
        ['event', $event],
        ['show', false],
        ['preparedAt', null],
        ['reason', F.__('لا رقم واتساب لهذا الطلب')]
      )
    }
    $stamped = R.same(R.prop($order, 'status_notice_event'), $event)
      ? R.call(F.optional(R.prop($order, 'status_notice_at')), 'toIso8601String', [])
      : null
    return R.m(['event', $event], ['show', true], ['reason', null], ['preparedAt', $stamped])
  }
}
R.register(OrderNotice)
