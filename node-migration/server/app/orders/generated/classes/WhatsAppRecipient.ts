// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { WhatsAppPhone } from '../../../invoices/generated/classes/WhatsAppPhone.js'
import { R } from '../../render/runtime.js'

export class WhatsAppRecipient {
  static fqcn = 'App\\Support\\WhatsAppRecipient'

  static async forOrder($order: any): Promise<any> {
    return WhatsAppPhone.normalize(R.prop(await R.prop($order, 'customer'), 'phone'))
  }
}
R.register(WhatsAppRecipient)
