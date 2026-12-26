// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { WhatsAppFeature } from '../../../invoices/generated/classes/WhatsAppFeature.js'
import { WhatsAppRecipient } from './WhatsAppRecipient.js'
import { WhatsAppConnections } from '../../../invoices/generated/classes/WhatsAppConnections.js'
import { WhatsAppTemplates } from '../../../invoices/generated/classes/WhatsAppTemplates.js'
import { WhatsAppStatus } from '../../../invoices/generated/classes/WhatsAppStatus.js'
import { R, F } from '../../render/runtime.js'
import { WhatsAppAutomation as Base } from '../../../invoices/generated/classes/WhatsAppAutomation.js'
import { extend } from '../../render/extend.js'

export const WhatsAppAutomation: any = extend(
  Base,
  class extends (Base as any) {
    static async decide($order: any, $event: any): Promise<any> {
      let $business: any,
        $mode: any,
        $dedupe: any,
        $phone: any,
        $connection: any,
        $template: any,
        $base: any,
        $skip: any,
        $message: any
      $event = R.s($event)
      if (!F.in_array($event, WhatsAppEvent.ALL, true)) {
        return null
      }
      $business = await Business.query().find(R.prop($order, 'business_id'))
      if (!R.t($business)) {
        return null
      }
      if (!R.t(WhatsAppEvent.allowedForBusiness(R.int(R.prop($business, 'id')), $event))) {
        return null
      }
      if ((await WhatsAppFeature.blockReason($business)) != null) {
        return null
      }
      $mode = await WhatsAppFeature.effectiveMode($business)
      $dedupe = WhatsAppAutomation.dedupeKey(R.prop($business, 'id'), R.prop($order, 'id'), $event)
      if (!R.t(await WhatsAppAutomation.eventEnabled(R.prop($business, 'id'), $event))) {
        return null
      }
      $phone = await WhatsAppRecipient.forOrder($order)
      $connection = await WhatsAppConnections.resolve($business)
      $template = await WhatsAppTemplates.resolve(
        $business,
        $event,
        $mode,
        R.prop(await R.prop($order, 'customer'), 'language')
      )
      $base = R.m(
        ['business_id', R.prop($business, 'id')],
        ['order_id', R.prop($order, 'id')],
        ['customer_id', R.prop($order, 'customer_id')],
        ['whatsapp_connection_id', R.prop($connection, 'id')],
        ['sender_phone_number_id', R.prop($connection, 'phone_number_id')],
        ['source_mode', $mode],
        ['event_type', $event],
        ['direction', 'outbound'],
        ['recipient_phone', $phone],
        ['template_name', R.prop($template, 'template_name')],
        [
          'language_code',
          R.call(
            $template,
            'languageFor',
            [R.prop(await R.prop($order, 'customer'), 'language')],
            true
          ),
        ],
        ['dedupe_key', $dedupe]
      )
      $skip =
        $phone == null
          ? WhatsAppStatus.SKIP_NO_RECIPIENT
          : $connection == null
            ? await WhatsAppConnections.whyNone($business)
            : $template == null
              ? WhatsAppStatus.SKIP_NO_TEMPLATE
              : null
      if ($skip != null) {
        return await WhatsAppAutomation.record(
          R.add(
            $base,
            R.m(
              ['status', WhatsAppStatus.SKIPPED],
              ['error_code', $skip],
              ['quota_consumed', false]
            )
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
      await F.whatsapp_dispatch(R.prop($message, 'id'), R.s(F.config('whatsapp.queue', 'whatsapp')))
      return $message
    }

    static dedupeKey($businessId: any, $orderId: any, $event: any): any {
      $businessId = R.int($businessId)
      $orderId = R.int($orderId)
      $event = R.s($event)
      return R.s($businessId) + ':' + R.s($orderId) + ':' + R.s($event)
    }

    static async handle($order: any, $event: any): Promise<any> {
      let $e: any
      $event = R.s($event)
      try {
        return await WhatsAppAutomation.decide($order, $event)
      } catch (err: any) {
        {
          $e = err
          F.report($e)
          return null
        }
      }
    }
  }
)
