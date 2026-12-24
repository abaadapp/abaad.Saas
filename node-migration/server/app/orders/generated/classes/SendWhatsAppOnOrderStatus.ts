// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppAutomation } from './WhatsAppAutomation.js'
import { R } from '../../render/runtime.js'

export class SendWhatsAppOnOrderStatus {
  static fqcn = 'App\\Listeners\\SendWhatsAppOnOrderStatus'

  async handle($event: any): Promise<any> {
    let $type: any
    $type = WhatsAppEvent.forBusinessTransition(
      R.int(R.prop(await R.prop($event, 'order'), 'business_id')),
      R.prop($event, 'from'),
      R.prop($event, 'to')
    )
    if ($type == null) {
      return null
    }
    await WhatsAppAutomation.handle(await R.prop($event, 'order'), $type)
  }
}
R.register(SendWhatsAppOnOrderStatus)
