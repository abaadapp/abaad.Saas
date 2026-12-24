// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppChat extends R.Model {
  static fqcn = "App\\Models\\WhatsAppChat"
  static meta = {"table":"whatsapp_chats","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","last_inbound_at":"datetime","last_message_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppChat","foreign":"whats_app_chat_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  connection(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppConnection", "whatsapp_connection_id"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  messages(): any {

return R.call(this, "hasMany", ["App\\Models\\WhatsAppChatMessage", "chat_id"]);
  }
}
R.register(WhatsAppChat)
