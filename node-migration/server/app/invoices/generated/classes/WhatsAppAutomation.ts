// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { Business } from './Business.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { MarketingSettings } from './MarketingSettings.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { InvoiceWhatsAppSend } from './InvoiceWhatsAppSend.js'
import { R, F, Cache } from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class WhatsAppAutomation {
  static fqcn = 'App\\Support\\WhatsAppAutomation'

  static async decideInvoice(
    $invoice: any,
    $event: any,
    $dedupe: any = null,
    $metadata: any = R.l()
  ): Promise<any> {
    let $manual: any,
      $business: any,
      $mode: any,
      $customer: any,
      _t1: any,
      $phone: any,
      $connection: any,
      $template: any,
      $base: any
    $event = R.s($event)
    if ($dedupe != null) $dedupe = R.s($dedupe)
    if (
      !F.in_array(
        $event,
        R.l(
          WhatsAppEvent.INVOICE_DUE_SOON,
          WhatsAppEvent.INVOICE_OVERDUE,
          WhatsAppEvent.INVOICE_PAID,
          WhatsAppEvent.INVOICE_SEND
        ),
        true
      )
    ) {
      return null
    }
    $manual = F.in_array($event, WhatsAppEvent.MANUAL, true)
    $business = await Business.query().find(R.prop($invoice, 'business_id'))
    if (!R.t($business) || (await WhatsAppFeature.blockReason($business)) != null) {
      return null
    }
    if (
      !R.t($manual) &&
      !R.t(WhatsAppEvent.allowedForBusiness(R.int(R.prop($business, 'id')), $event))
    ) {
      return null
    }
    if (
      !R.t($manual) &&
      !R.t(await WhatsAppAutomation.eventEnabled(R.prop($business, 'id'), $event))
    ) {
      return null
    }
    $mode = await WhatsAppFeature.effectiveMode($business)
    $customer = await R.prop($invoice, 'customer')
    $phone = WhatsAppPhone.normalize(
      R.t((_t1 = R.prop($customer, 'contact_phone'))) ? _t1 : R.prop($customer, 'phone')
    )
    $connection = await WhatsAppConnections.resolve($business)
    $template = await WhatsAppTemplates.resolve($business, $event, $mode)
    $base = R.add(
      R.m(
        ['business_id', R.prop($business, 'id')],
        ['order_id', null],
        ['customer_invoice_id', R.prop($invoice, 'id')],
        ['customer_id', R.prop($invoice, 'customer_id')],
        ['whatsapp_connection_id', R.prop($connection, 'id')],
        ['sender_phone_number_id', R.prop($connection, 'phone_number_id')],
        ['source_mode', $mode],
        ['event_type', $event],
        ['direction', 'outbound'],
        ['recipient_phone', $phone],
        ['template_name', R.prop($template, 'template_name')],
        ['language_code', R.call($template, 'languageFor', [R.prop($customer, 'language')], true)],
        [
          'dedupe_key',
          $dedupe ??
            'inv:' +
              R.s(R.prop($business, 'id')) +
              ':' +
              R.s(R.prop($invoice, 'id')) +
              ':' +
              R.s($event),
        ]
      ),
      R.same($metadata, R.l()) ? R.l() : R.m(['metadata', $metadata])
    )
    return await WhatsAppAutomation.enqueue($base, $phone, $connection, $template)
  }

  static async enqueue($base: any, $phone: any, $connection: any, $template: any): Promise<any> {
    let $business: any, $skip: any, $message: any
    if ($phone != null) $phone = R.s($phone)
    $skip =
      $phone == null
        ? WhatsAppStatus.SKIP_NO_RECIPIENT
        : $connection == null
          ? ($business = await Business.query().find(R.at($base, 'business_id'))) != null
            ? await WhatsAppConnections.whyNone($business)
            : WhatsAppStatus.SKIP_NO_CONNECTION
          : $template == null
            ? WhatsAppStatus.SKIP_NO_TEMPLATE
            : null
    if ($skip != null) {
      return await WhatsAppAutomation.record(
        R.add(
          $base,
          R.m(['status', WhatsAppStatus.SKIPPED], ['error_code', $skip], ['quota_consumed', false])
        )
      )
    }
    $message = await WhatsAppAutomation.record(
      R.add(
        $base,
        R.m(['status', WhatsAppStatus.QUEUED], ['quota_consumed', false], ['queued_at', F.now()])
      )
    )
    if ($message == null) {
      return null
    }
    R.call(F.whatsapp_dispatch(R.prop($message, 'id')), 'onQueue', [
      R.s(F.config('whatsapp.queue', 'whatsapp')),
    ])
    return $message
  }

  static async eventEnabled($businessId: any, $event: any): Promise<any> {
    let $key: any
    $businessId = R.int($businessId)
    $event = R.s($event)
    $key = R.at(WhatsAppEvent.SETTING_KEYS, $event) ?? null
    if ($key == null) {
      return false
    }
    return (R.at(await MarketingSettings.group($businessId, 'whatsapp'), $key) ?? '0') !== '0'
  }

  static handlePreparation($businessId: any, $preparationId: any, $from: any, $to: any): any {
    $businessId = R.int($businessId)
    $preparationId = R.int($preparationId)
    if ($from != null) $from = R.s($from)
    $to = R.s($to)
    return F.whatsapp_task($businessId)
  }

  static async record($attributes: any): Promise<any> {
    return await Contention.attempt(async () => await WhatsAppMessage.query().create($attributes))
  }

  static async sendInvoiceNow($invoice: any): Promise<any> {
    let $code: any, $lock: any, $recent: any, $attempt: any, $message: any, $e: any
    $code = await InvoiceWhatsAppSend.unavailable($invoice)
    if ($code != null) {
      return R.m(['state', 'unavailable'], ['message', null], ['code', $code])
    }
    $lock = Cache.lock(
      'wa-inv-send:' + R.s(R.prop($invoice, 'business_id')) + ':' + R.s(R.prop($invoice, 'id')),
      15
    )
    try {
      if (!R.t(R.call($lock, 'block', [5]))) {
        return R.m(['state', 'busy'], ['message', null], ['code', null])
      }
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Contracts\\Cache\\LockTimeoutException')) {
        return R.m(['state', 'busy'], ['message', null], ['code', null])
      } else throw err
    }
    try {
      $recent = await InvoiceWhatsAppSend.recent($invoice)
      if ($recent != null) {
        return R.m(['state', 'duplicate'], ['message', $recent], ['code', null])
      }
      $attempt = R.add(
        await R.call(
          R.call(
            R.call(
              WhatsAppMessage.query().where('business_id', R.prop($invoice, 'business_id')),
              'where',
              ['customer_invoice_id', R.prop($invoice, 'id')]
            ),
            'where',
            ['event_type', WhatsAppEvent.INVOICE_SEND]
          ),
          'count',
          []
        ),
        1
      )
      $message = await WhatsAppAutomation.decideInvoice(
        $invoice,
        WhatsAppEvent.INVOICE_SEND,
        'inv:' +
          R.s(R.prop($invoice, 'business_id')) +
          ':' +
          R.s(R.prop($invoice, 'id')) +
          ':' +
          R.s(WhatsAppEvent.INVOICE_SEND) +
          ':' +
          R.s($attempt)
      )
      return $message != null && R.same(R.prop($message, 'status'), WhatsAppStatus.QUEUED)
        ? R.m(['state', 'queued'], ['message', $message], ['code', null])
        : R.m(['state', 'failed'], ['message', $message], ['code', R.prop($message, 'error_code')])
    } catch (err: any) {
      {
        $e = err
        F.report($e)
        return R.m(['state', 'failed'], ['message', null], ['code', null])
      }
    } finally {
      R.call($lock, 'release', [])
    }
  }
}
R.register(WhatsAppAutomation)
