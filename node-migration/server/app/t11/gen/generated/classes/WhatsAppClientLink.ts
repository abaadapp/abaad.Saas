// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppClientLink extends R.Model {
  static fqcn = "App\\Models\\WhatsAppClientLink"
  static meta = {"table":"whatsapp_client_links","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","expires_at":"datetime","opened_at":"datetime","connected_at":"datetime","revoked_at":"datetime","attempts":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppClientLink","foreign":"whats_app_client_link_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  connection(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppConnection", "whatsapp_connection_id"]);
  }
}
R.register(WhatsAppClientLink)
