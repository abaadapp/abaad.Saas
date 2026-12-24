// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppMessagePack extends R.Model {
  static fqcn = "App\\Models\\WhatsAppMessagePack"
  static meta = {"table":"whatsapp_message_packs","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","amount":"decimal:3","decided_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppMessagePack","foreign":"whats_app_message_pack_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  invoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\Invoice"]);
  }
}
R.register(WhatsAppMessagePack)
