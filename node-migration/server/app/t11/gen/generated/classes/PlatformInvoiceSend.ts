// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PlatformInvoiceSend extends R.Model {
  static fqcn = "App\\Models\\PlatformInvoiceSend"
  static meta = {"table":"platform_invoice_sends","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","attempts":"integer","sent_at":"datetime","delivered_at":"datetime","read_at":"datetime","failed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PlatformInvoiceSend","foreign":"platform_invoice_send_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(PlatformInvoiceSend)
