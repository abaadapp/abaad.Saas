// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Business } from './Business.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { R, F } from '../../render/runtime.js'

export class InvoiceWhatsAppSend {
  static fqcn = 'App\\Support\\InvoiceWhatsAppSend'
  static get REASONS(): any {
    return R.once(this, 'REASONS', () =>
      R.m(
        ['switch_off', 'الإرسال الآلي للفواتير غير مفعّل بعد — شارك الرابط يدويًا.'],
        ['not_issued', 'الفاتورة لم تُصدَر بعد — تُرسَل بعد إصدارها.'],
        ['cancelled', 'الفاتورة ملغاة — لا تُرسَل.'],
        ['no_recipient', 'لا رقم واتساب لهذا العميل — أضِفه في بطاقته.'],
        ['invalid_phone', 'رقم العميل غير صالح لواتساب — راجِعه في بطاقته.'],
        [
          'no_template',
          'قالبُ «إرسال الفاتورة» غير معتمَدٍ عند واتساب بعد — الإرسال التلقائيّ غير متاح الآن.',
        ],
        ['no_link', 'تعذّر تجهيز رابط الفاتورة الآمن — حاول لاحقًا.']
      )
    )
  }
  static get WINDOW_MINUTES(): any {
    return R.once(this, 'WINDOW_MINUTES', () => 10)
  }
  static get LIVE(): any {
    return R.once(this, 'LIVE', () =>
      R.l(WhatsAppStatus.QUEUED, WhatsAppStatus.SENT, WhatsAppStatus.DELIVERED, WhatsAppStatus.READ)
    )
  }

  static async last($invoice: any): Promise<any> {
    let $m: any
    $m = await R.call(
      R.call(
        R.call(
          R.call(
            WhatsAppMessage.query().where('business_id', R.prop($invoice, 'business_id')),
            'where',
            ['customer_invoice_id', R.prop($invoice, 'id')]
          ),
          'where',
          ['event_type', WhatsAppEvent.INVOICE_SEND]
        ),
        'latest',
        ['id']
      ),
      'first',
      [R.l('id', 'status', 'error_code', 'created_at')]
    )
    return $m == null
      ? null
      : R.m(
          ['status', R.s(R.prop($m, 'status'))],
          ['label', WhatsAppStatus.label(R.s(R.prop($m, 'status')))],
          ['at', R.call(R.prop($m, 'created_at'), 'format', ['Y-m-d H:i'], true)],
          [
            'reason',
            R.prop($m, 'error_code') != null &&
            (R.at(InvoiceWhatsAppSend.REASONS, R.prop($m, 'error_code')) != null ||
              WhatsAppStatus.reason(R.prop($m, 'error_code')) != null)
              ? InvoiceWhatsAppSend.reason(R.prop($m, 'error_code'))
              : null,
          ]
        )
  }

  static async panel($invoice: any): Promise<any> {
    let $code: any
    $code = await InvoiceWhatsAppSend.unavailable($invoice)
    return R.m(
      ['available', $code == null],
      ['reason', InvoiceWhatsAppSend.reason($code)],
      ['last', await InvoiceWhatsAppSend.last($invoice)]
    )
  }

  static reason($code: any): any {
    if ($code != null) $code = R.s($code)
    if ($code == null) {
      return null
    }
    return F.__(
      R.at(InvoiceWhatsAppSend.REASONS, $code) ??
        WhatsAppStatus.reason($code) ??
        'الإرسال التلقائيّ غير متاح الآن.'
    )
  }

  static async recent($invoice: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              WhatsAppMessage.query().where('business_id', R.prop($invoice, 'business_id')),
              'where',
              ['customer_invoice_id', R.prop($invoice, 'id')]
            ),
            'where',
            ['event_type', WhatsAppEvent.INVOICE_SEND]
          ),
          'where',
          [
            ($q: any): any =>
              R.call(R.call($q, 'where', ['status', WhatsAppStatus.QUEUED]), 'orWhere', [
                ($q: any): any =>
                  R.call(R.call($q, 'whereIn', ['status', InvoiceWhatsAppSend.LIVE]), 'where', [
                    'created_at',
                    '>=',
                    R.call(F.now(), 'subMinutes', [InvoiceWhatsAppSend.WINDOW_MINUTES]),
                  ]),
              ]),
          ]
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
  }

  static async unavailable($invoice: any): Promise<any> {
    let $business: any,
      $code: any,
      $connection: any,
      $template: any,
      $customer: any,
      _t1: any,
      $raw: any
    if (!R.t(F.config('whatsapp.invoice_send_enabled', false))) {
      return 'switch_off'
    }
    if (R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED)) {
      return 'cancelled'
    }
    if (!R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
      return 'not_issued'
    }
    $business = await Business.query().find(R.prop($invoice, 'business_id'))
    if (!R.t($business)) {
      return WhatsAppStatus.SKIP_NO_CONNECTION
    }
    if (($code = await WhatsAppFeature.blockReason($business)) != null) {
      return $code
    }
    $connection = await WhatsAppConnections.resolve($business)
    if ($connection == null) {
      return await WhatsAppConnections.whyNone($business)
    }
    $template = await WhatsAppTemplates.resolve(
      $business,
      WhatsAppEvent.INVOICE_SEND,
      await WhatsAppFeature.effectiveMode($business)
    )
    if (
      $template == null ||
      !R.same(R.prop($template, 'meta_status'), WhatsAppTemplates.APPROVED)
    ) {
      return 'no_template'
    }
    $customer = await R.prop($invoice, 'customer')
    $raw = F.trim(
      R.s(R.t((_t1 = R.prop($customer, 'contact_phone'))) ? _t1 : R.prop($customer, 'phone'))
    )
    if ($raw === '') {
      return 'no_recipient'
    }
    return WhatsAppPhone.normalize($raw) == null ? 'invalid_phone' : null
  }
}
R.register(InvoiceWhatsAppSend)
