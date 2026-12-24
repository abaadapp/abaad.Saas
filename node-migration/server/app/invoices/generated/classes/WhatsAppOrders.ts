// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class WhatsAppOrders {
  static fqcn = 'App\\Support\\WhatsAppOrders'

  static prepared($invoiceId: any): any {
    $invoiceId = R.int($invoiceId)
    return F.whatsapp_order($invoiceId)
  }
}
R.register(WhatsAppOrders)
