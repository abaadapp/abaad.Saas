// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppMessage extends R.Model {
  static fqcn = "App\\Models\\WhatsAppMessage"
  static meta = {"table":"whatsapp_messages","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","quota_consumed":"boolean","metadata":"array","queued_at":"datetime","sent_at":"datetime","delivered_at":"datetime","read_at":"datetime","failed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppMessage","foreign":"whats_app_message_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  connection(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppConnection", "whatsapp_connection_id"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  customerInvoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerInvoice"]);
  }

  order(): any {

return R.call(this, "belongsTo", ["App\\Models\\Order"]);
  }
}
R.register(WhatsAppMessage)
