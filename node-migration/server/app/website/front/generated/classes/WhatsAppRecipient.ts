// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { R } from '../../runtime/index.js'

export class WhatsAppRecipient {
  static fqcn = "App\\Support\\WhatsAppRecipient"

  static async forOrder($order: any): Promise<any> {

return WhatsAppPhone.normalize(R.prop((await R.prop($order, "customer")), "phone"));
  }
}
R.register(WhatsAppRecipient)
