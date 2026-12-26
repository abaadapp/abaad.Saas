// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppMessagePrice extends R.Model {
  static fqcn = "App\\Models\\WhatsAppMessagePrice"
  static meta = {"table":"whatsapp_message_prices","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","billable":"boolean","delivered_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppMessagePrice","foreign":"whats_app_message_price_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }
}
R.register(WhatsAppMessagePrice)
