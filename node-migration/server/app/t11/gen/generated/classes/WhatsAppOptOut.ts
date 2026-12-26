// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppOptOut extends R.Model {
  static fqcn = "App\\Models\\WhatsAppOptOut"
  static meta = {"table":"whatsapp_optouts","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at",null],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppOptOut","foreign":"whats_app_opt_out_id","fillable":[],"with":[],"appends":[],"events":false}
  static get META(): any { return R.once(this, 'META', () => "meta") }
  static get CUSTOMER(): any { return R.once(this, 'CUSTOMER', () => "customer") }
}
R.register(WhatsAppOptOut)
